from __future__ import annotations

import asyncio
import json
from collections.abc import Awaitable, Callable
from typing import Any, Protocol

import aio_pika
from loguru import logger

from src.core.config import AppConfig


class IEventBus(Protocol):
    async def initialize(self) -> None: ...

    async def publish(
        self, event_type_name: str, event_data: dict[str, Any]
    ) -> bool: ...

    async def subscribe(
        self,
        event_type_name: str,
        callback: Callable[[dict[str, Any]], Awaitable[None]],
    ): ...

    async def close(self) -> None: ...


class EventBus(IEventBus):
    """Asynchronous RabbitMQ event bus with a long-lived robust connection."""

    def __init__(self, app_config: AppConfig) -> None:
        self.app_config = app_config
        self.exchange_name: str = app_config.messaging.exchange or "mc_event_bus"
        self._connection: aio_pika.abc.AbstractRobustConnection | None = None
        self._channel: aio_pika.abc.AbstractRobustChannel | None = None
        self._exchange: aio_pika.abc.AbstractRobustExchange | None = None
        self._subscriptions: list[tuple[aio_pika.abc.AbstractRobustQueue, str]] = []
        self._initialization_lock = asyncio.Lock()

    async def initialize(self) -> None:
        async with self._initialization_lock:
            if (
                self._connection is not None
                and not self._connection.is_closed
                and self._exchange is not None
            ):
                return
            await self._connect()

    async def _connect(self) -> None:
        self._connection = None
        self._channel = None
        self._exchange = None
        connection: aio_pika.abc.AbstractRobustConnection | None = None

        try:
            connection = await aio_pika.connect_robust(
                host=self.app_config.messaging.rabbitmq_host,
                port=self.app_config.messaging.rabbitmq_port,
                login=self.app_config.messaging.rabbitmq_username,
                password=self.app_config.messaging.rabbitmq_password,
                virtualhost=self.app_config.messaging.virtual_host,
                heartbeat=600,
                timeout=5,
            )
            channel = await connection.channel(
                publisher_confirms=True,
                on_return_raises=True,
            )
            exchange = await channel.declare_exchange(
                self.exchange_name,
                aio_pika.ExchangeType.DIRECT,
                durable=False,
                auto_delete=False,
            )
        except (
            aio_pika.exceptions.AMQPException,
            OSError,
            TimeoutError,
            aio_pika.exceptions.ChannelInvalidStateError,
        ) as error:
            if connection is not None and not connection.is_closed:
                await connection.close()
            logger.warning(
                f"RabbitMQ unavailable; event publishing will retry: {error}"
            )
            return

        self._connection = connection
        self._channel = channel
        self._exchange = exchange
        logger.info(f"Connected to RabbitMQ exchange [{self.exchange_name}]")

    async def publish(self, event_type_name: str, event_data: dict[str, Any]) -> bool:
        """
        Publish an integration event to RabbitMQ using context manager.

        Parameters
            event_type_name: event type name
            event_data: event data
            exchange_name: optional exchange name, defaults to instance exchange name

        Return
            bool: True if the message was published successfully, False otherwise.
        """
        if (
            self._connection is None
            or self._connection.is_closed
            or self._exchange is None
        ):
            await self.initialize()

        exchange = self._exchange
        if exchange is None:
            logger.error(
                f"Cannot publish event [{event_type_name}]: RabbitMQ unavailble"
            )
            return False

        try:
            await exchange.publish(
                aio_pika.Message(
                    body=json.dumps(event_data, ensure_ascii=False).encode("utf-8"),
                    delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
                    headers={"traceparent": event_type_name},
                ),
                routing_key=event_type_name,
                mandatory=True,
            )
        except (
            aio_pika.exceptions.AMQPException,
            aio_pika.exceptions.ChannelInvalidStateError,
            OSError,
            TimeoutError,
        ) as error:
            logger.error(f"Error publishing event [{event_type_name}]: {error}")
            return False

        logger.info(
            f"Published event [{event_type_name}] to exchange: [{self.exchange_name}]"
        )
        return True

    async def subscribe(
        self,
        event_type_name: str,
        callback: Callable[[dict[str, Any]], Awaitable[None]],
    ):
        """Subscribe to an event type using direct connection"""
        if (
            self._connection is None
            or self._connection.is_closed
            or self._exchange is None
        ):
            await self.initialize()

        channel = self._channel
        if channel is None:
            raise RuntimeError("Cannot subscribe: RabbitMQ unavailble")

        queue = await channel.declare_queue(f"{event_type_name}_queue", durable=True)
        await queue.bind(self.exchange_name, routing_key=event_type_name)

        async def on_message(message: aio_pika.abc.AbstractIncomingMessage) -> None:
            async with message.process(requeue=False):
                data = json.loads(message.body.decode("utf-8"))
                if not isinstance(data, dict):
                    raise ValueError("RabbitMQ event payload must be a JSON object")
                await callback(data)

        consumer_tag = await queue.consume(on_message)
        self._subscriptions.append((queue, consumer_tag))
        logger.info(f"Subscribed to event [{event_type_name}]")
        return consumer_tag

    async def close(self) -> None:
        subscriptions, self._subscriptions = self._subscriptions, []
        connection = self._connection
        self._connection = None
        self._channel = None
        self._exchange = None

        try:
            for queue, consumer_tag in subscriptions:
                await queue.cancel(consumer_tag)
        finally:
            if connection is not None and not connection.is_closed:
                await connection.close()
