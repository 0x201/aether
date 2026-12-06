import { ConfigService } from "@nestjs/config"
import { describe, beforeEach, it, expect, vi } from "vitest"

import { RedisService } from "./redis.service.js"

interface MockRedisInstance {
  status: string
  connectCalls: number
  pingCalls: number
  getCalls: number
  setCalls: unknown[][]
  setexCalls: Array<[string, number, string]>
  subscribedChannels: string[]
  unsubscribedChannels: string[]
  quitCalls: number
  disconnectCalls: number
  emitMessage(channel: string, message: string): void
}

const { clients, failNextConnect } = vi.hoisted(() => ({
  clients: [] as MockRedisInstance[],
  failNextConnect: { value: false },
}))

vi.mock("ioredis", () => {
  class MockRedis {
    status = "wait"
    connectCalls = 0
    pingCalls = 0
    getCalls = 0
    setCalls: unknown[][] = []
    setexCalls: Array<[string, number, string]> = []
    subscribedChannels: string[] = []
    unsubscribedChannels: string[] = []
    quitCalls = 0
    disconnectCalls = 0
    private messageHandler: ((channel: string, message: string) => void) | undefined

    constructor(readonly options: unknown) {
      clients.push(this)
    }

    async connect(): Promise<void> {
      this.connectCalls++
      if (failNextConnect.value) {
        failNextConnect.value = false
        throw new Error("Unable to connect")
      }
      this.status = "ready"
    }

    async ping(): Promise<string> {
      this.pingCalls++
      return "PONG"
    }

    async get(): Promise<string | null> {
      this.getCalls++
      return "cached"
    }

    async set(...args: unknown[]): Promise<string> {
      this.setCalls.push(args)
      return "OK"
    }

    async setex(key: string, ttl: number, value: string): Promise<string> {
      this.setexCalls.push([key, ttl, value])
      return "OK"
    }

    async del(): Promise<number> {
      return 1
    }

    async exists(): Promise<number> {
      return 1
    }

    async incr(): Promise<number> {
      return 1
    }

    async publish(): Promise<number> {
      return 1
    }

    async subscribe(channel: string): Promise<number> {
      this.subscribedChannels.push(channel)
      return 1
    }

    async unsubscribe(channel: string): Promise<number> {
      this.unsubscribedChannels.push(channel)
      return 1
    }

    duplicate(): MockRedis {
      return new MockRedis(this.options)
    }

    on(event: string, handler: (...args: unknown[]) => void): this {
      if (event === "message") {
        this.messageHandler = (channel, message) => handler(channel, message)
      }
      return this
    }

    emitMessage(channel: string, message: string): void {
      this.messageHandler?.(channel, message)
    }

    async quit(): Promise<string> {
      this.quitCalls++
      this.status = "end"
      return "OK"
    }

    disconnect(): void {
      this.disconnectCalls++
      this.status = "end"
    }
  }
  return { Redis: MockRedis }
})

describe("RedisService", () => {
  let service: RedisService

  beforeEach(() => {
    clients.length = 0
    failNextConnect.value = false
    service = new RedisService(
      new ConfigService({
        cache: {
          host: "localhost",
          port: 6379,
          password: "",
          db: 0,
          ssl: false,
          tls: { rejectUnauthorized: true },
        },
      }),
    )
  })

  it("connects and verifies Redis during module initialization", async () => {
    await service.onModuleInit()

    expect(clients).toHaveLength(1)
    expect(clients[0].connectCalls).toBe(1)
    expect(clients[0].pingCalls).toBe(1)
    expect(service.getConnectionStatus()).toBe("ready")

    await service.onModuleDestroy()
    expect(clients[0].quitCalls).toBe(1)
  })

  it("keeps pub/sub traffic on a dedicated Redis connection", async () => {
    await service.onModuleInit()
    const handler = vi.fn()

    await service.subscribe("books", handler)
    await service.get("book:1")
    clients[1].emitMessage("books", "updated")
    await Promise.resolve()

    expect(clients).toHaveLength(2)
    expect(clients[0].getCalls).toBe(1)
    expect(clients[1].subscribedChannels).toEqual(["books"])
    expect(handler).toHaveBeenCalledWith("updated")

    await service.unsubscribe("books", handler)
    expect(clients[1].unsubscribedChannels).toEqual(["books"])
    await service.onModuleDestroy()
  })

  it("uses SETEX for expiring values and rejects an invalid TTL", async () => {
    await service.onModuleInit()
    await service.set("book:1", "value", 60)

    expect(clients[0].setexCalls).toEqual([["book:1", 60, "value"]])
    expect(clients[0].setCalls).toHaveLength(0)
    await expect(service.set("book:1", "value", 0)).rejects.toThrow(RangeError)

    await service.onModuleDestroy()
  })

  it("fails application initialization if Redis cannot connect", async () => {
    failNextConnect.value = true

    await expect(service.onModuleInit()).rejects.toThrow("Unable to connect")
    expect(clients[0].disconnectCalls).toBe(1)
    expect(service.getConnectionStatus()).toBe("not_initialized")
  })

  it("can shut down when no Redis client was created", async () => {
    await expect(service.onModuleDestroy()).resolves.toBeUndefined()
  })
})
