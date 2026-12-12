import { readFileSync } from "fs"

import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { Redis, RedisOptions } from "ioredis"

import { CacheConfig } from "@/src/config/config.interface.js"

type RedisMessageHandler = (message: string) => void | Promise<void>

const INITIAL_CONNECTION_TIMEOUT_MS = 30_000
const MAX_RECONNECT_DELAY_MS = 5_000
const RECONNECT_JITTER_MS = 500

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis | undefined
  private subscriber: Redis | undefined
  private subscriberConnection: Promise<Redis> | undefined
  private readonly subscriptions = new Map<string, Set<RedisMessageHandler>>()
  private subscriptionQueue: Promise<void> = Promise.resolve()
  private readonly logger = new Logger(RedisService.name)
  private readonly options: RedisOptions

  constructor(private readonly configService: ConfigService) {
    const cacheConfig = this.configService.getOrThrow<CacheConfig>("cache")
    this.options = {
      host: cacheConfig.host,
      port: cacheConfig.port,
      username: cacheConfig.username,
      password: cacheConfig.password || undefined,
      db: cacheConfig.db,
      lazyConnect: true,
      enableReadyCheck: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 2,
      connectTimeout: 10_000,
      keepAlive: 10_000,
      retryStrategy: (attempt: number) => {
        const delay = Math.min(100 * 2 ** (attempt - 1), MAX_RECONNECT_DELAY_MS)
        return delay + Math.floor(Math.random() * RECONNECT_JITTER_MS)
      },
    }

    if (cacheConfig.ssl) {
      this.options.tls = {
        ...(cacheConfig.tls.ca ? { ca: readFileSync(cacheConfig.tls.ca, "utf8") } : {}),
        rejectUnauthorized: cacheConfig.tls.rejectUnauthorized,
      }
    }
  }

  async onModuleInit(): Promise<void> {
    const client = new Redis(this.options)
    this.client = client
    this.attachConnectionLogging(client, "command")

    try {
      await this.connectAndVerify(client, "command")
    } catch (error) {
      this.client = undefined
      throw error
    }
  }

  private attachConnectionLogging(client: Redis, connectionName: string): void {
    this.logger.log("🚀 Initializing Redis client...")
    client.on("connect", () => {
      this.logger.log(`Redis ${connectionName} connection established`)
    })
    client.on("ready", () => {
      this.logger.log(`Redis ${connectionName} connection is ready`)
    })
    client.on("error", (error: Error) => {
      this.logger.error(`Redis ${connectionName} connection error: ${error.message}`)
    })
    client.on("reconnecting", (delay: number) => {
      this.logger.warn(`Redis ${connectionName} reconnecting in ${delay}ms`)
    })
    client.on("end", () => {
      this.logger.warn(`Redis ${connectionName} connection ended`)
    })
  }

  private async connectAndVerify(client: Redis, connectionName: string): Promise<void> {
    let timeout: NodeJS.Timeout | undefined

    try {
      await Promise.race([
        client.connect(),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(
            () => reject(new Error(`Redis ${connectionName} connection timed out`)),
            INITIAL_CONNECTION_TIMEOUT_MS,
          )
        }),
      ])
      await client.ping()
    } catch (error) {
      client.disconnect()
      throw error
    } finally {
      if (timeout) {
        clearTimeout(timeout)
      }
    }
  }

  private getClient(): Redis {
    if (!this.client) {
      throw new Error("Redis command connection has not been initialized")
    }

    return this.client
  }

  private getSubscriber(): Promise<Redis> {
    if (this.subscriberConnection) {
      return this.subscriberConnection
    }

    const subscriber = this.getClient().duplicate({ lazyConnect: true })
    this.subscriber = subscriber
    this.attachConnectionLogging(subscriber, "subscriber")
    subscriber.on("message", (channel: string, message: string) => {
      for (const handler of this.subscriptions.get(channel) ?? []) {
        void Promise.resolve()
          .then(() => handler(message))
          .catch((error: unknown) => {
            this.logger.error(`Redis subscriber handler failed for "${channel}"`, error)
          })
      }
    })

    const connection = this.connectAndVerify(subscriber, "subscriber")
      .then(() => subscriber)
      .catch((error: unknown) => {
        this.subscriber = undefined
        this.subscriberConnection = undefined
        throw error
      })
    this.subscriberConnection = connection
    return connection
  }

  private serializeSubscriptionOperation<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.subscriptionQueue.then(operation, operation)
    this.subscriptionQueue = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }

  async set(key: string, value: string, ttl?: number): Promise<void> {
    if (ttl !== undefined && (!Number.isInteger(ttl) || ttl <= 0)) {
      throw new RangeError("Redis TTL must be a positive integer number of seconds")
    }

    const client = this.getClient()
    if (ttl !== undefined) {
      await client.setex(key, ttl, value)
      return
    }
    await client.set(key, value)
  }

  async get(key: string): Promise<string | null> {
    const client = this.getClient()
    return client.get(key)
  }

  async del(key: string): Promise<number> {
    const client = this.getClient()
    return client.del(key)
  }

  async exists(key: string): Promise<boolean> {
    const client = this.getClient()
    return (await client.exists(key)) === 1
  }

  async incr(key: string): Promise<number> {
    const client = this.getClient()
    return client.incr(key)
  }

  async publish(channel: string, message: string): Promise<number> {
    const client = this.getClient()
    return client.publish(channel, message)
  }

  async subscribe(channel: string, handler: RedisMessageHandler): Promise<void> {
    if (!channel.trim()) {
      throw new TypeError("Redis channel must not be empty")
    }
    return this.serializeSubscriptionOperation(async () => {
      const existingHandlers = this.subscriptions.get(channel)
      if (existingHandlers) {
        existingHandlers.add(handler)
        return
      }

      const handlers = new Set([handler])
      this.subscriptions.set(channel, handlers)

      try {
        await (await this.getSubscriber()).subscribe(channel)
      } catch (error) {
        this.subscriptions.delete(channel)
        throw error
      }
    })
  }

  async unsubscribe(channel: string, handler?: RedisMessageHandler): Promise<void> {
    return this.serializeSubscriptionOperation(async () => {
      const handlers = this.subscriptions.get(channel)
      if (!handlers) {
        return
      }

      if (handler) {
        if (!handlers.has(handler)) {
          return
        }
        if (handlers.size > 1) {
          handlers.delete(handler)
          return
        }
      }

      if (this.subscriber) {
        await this.subscriber.unsubscribe(channel)
      }
      this.subscriptions.delete(channel)
    })
  }

  getConnectionStatus(): string {
    return this.client?.status ?? "not_initialized"
  }

  async ping(): Promise<string> {
    const client = this.getClient()
    return client.ping()
  }

  async onModuleDestroy(): Promise<void> {
    await this.subscriptionQueue

    const clients = [this.subscriber, this.client].filter(
      (client): client is Redis => client !== undefined,
    )
    const results = await Promise.allSettled(
      clients.map(async (client) => {
        if (client.status === "ready") {
          await client.quit()
          return
        }
        client.disconnect()
      }),
    )
    this.subscriptions.clear()

    const errors = results.flatMap((result) =>
      result.status === "rejected" ? [result.reason] : [],
    )
    if (errors.length > 0) {
      const error = new AggregateError(errors, "Failed to close Redis connection")
      this.logger.error(error.message, error.stack)
      throw error
    }
  }
}
