import Redis from 'ioredis';
import { Kafka, type Producer } from 'kafkajs';
import { v4 as uuidv4 } from 'uuid';

export interface CloudOpsEvent<T = Record<string, unknown>> {
  eventId: string;
  eventType: string;
  sourceService: string;
  timestamp: string;
  correlationId: string;
  payload: T;
}

export class DualEventBus {
  private readonly pub: Redis;
  private readonly sub: Redis;
  private readonly kafkaEnabled: boolean;
  private kafkaProducer: Producer | null = null;

  constructor(private readonly serviceName: string) {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    this.pub = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
    this.sub = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
    this.kafkaEnabled = process.env.KAFKA_ENABLED === 'true';
  }

  async connect(): Promise<void> {
    await Promise.all([this.pub.connect(), this.sub.connect()]);
    if (this.kafkaEnabled) {
      const brokers = (process.env.KAFKA_BROKERS || 'kafka:9092').split(',');
      const kafka = new Kafka({ clientId: this.serviceName, brokers });
      this.kafkaProducer = kafka.producer();
      await this.kafkaProducer.connect();
    }
  }

  async publish<T>(
    redisChannel: string,
    kafkaTopic: string,
    eventType: string,
    payload: T,
    correlationId?: string,
  ): Promise<CloudOpsEvent<T>> {
    const envelope: CloudOpsEvent<T> = {
      eventId: uuidv4(),
      eventType,
      sourceService: this.serviceName,
      timestamp: new Date().toISOString(),
      correlationId: correlationId || uuidv4(),
      payload,
    };
    const serialized = JSON.stringify(envelope);
    await this.pub.publish(redisChannel, serialized);
    if (this.kafkaProducer) {
      await this.kafkaProducer.send({
        topic: kafkaTopic,
        messages: [{ key: envelope.eventId, value: serialized }],
      });
    }
    return envelope;
  }

  async subscribe(redisChannel: string, handler: (event: CloudOpsEvent) => Promise<void> | void): Promise<void> {
    await this.sub.subscribe(redisChannel);
    this.sub.on('message', async (channel, raw) => {
      if (channel !== redisChannel) return;
      const parsed = JSON.parse(raw) as CloudOpsEvent;
      await handler(parsed);
    });
  }

  async disconnect(): Promise<void> {
    if (this.kafkaProducer) {
      await this.kafkaProducer.disconnect();
    }
    this.pub.disconnect();
    this.sub.disconnect();
  }
}
