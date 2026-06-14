import json
import signal
import sys
from confluent_kafka import Consumer as ConfluentConsumer, KafkaError
from config.settings import settings
import structlog

logger = structlog.get_logger()

class KafkaConsumerBase:
    """
    Base Kafka consumer class with graceful shutdown, offset commit control,
    and failure handling.
    """
    
    def __init__(self, topic: str, group_id: str):
        self.topic = topic
        self.group_id = group_id
        self.running = True
        
        config = {
            "bootstrap.servers": settings.kafka_bootstrap_servers,
            "group.id": group_id,
            "auto.offset.reset": "earliest",
            "enable.auto.commit": False
        }
        
        # Add SASL authentication if credentials are provided
        if settings.kafka_username and settings.kafka_password:
            config.update({
                "security.protocol": "SASL_SSL",
                "sasl.mechanisms": "PLAIN",
                "sasl.username": settings.kafka_username,
                "sasl.password": settings.kafka_password.get_secret_value()
            })
        
        self.consumer = ConfluentConsumer(config)
        self.consumer.subscribe([self.topic])
        
        # Register graceful shutdown on SIGINT / SIGTERM
        signal.signal(signal.SIGINT, self._signal_handler)
        signal.signal(signal.SIGTERM, self._signal_handler)
        
        logger.info("Kafka consumer initialized", topic=self.topic, group_id=self.group_id)
    
    def _signal_handler(self, signum, frame):
        logger.info("Received shutdown signal, stopping consumer", signal=signum)
        self.running = False
    
    def process_message(self, key: str, payload: dict):
        """
        Override this method in subclasses to implement custom message processing logic.
        """
        raise NotImplementedError("Subclasses must implement process_message()")
    
    def run(self):
        """
        Main consumer loop: polls messages, deserializes JSON, processes, and commits offsets.
        """
        logger.info("Starting Kafka consumer loop", topic=self.topic)
        
        try:
            while self.running:
                msg = self.consumer.poll(timeout=1.0)
                
                if msg is None:
                    continue
                    
                if msg.error():
                    if msg.error().code() == KafkaError._PARTITION_EOF:
                        logger.debug("Reached end of partition", partition=msg.partition(), offset=msg.offset())
                    else:
                        logger.error("Kafka consumer error", error=msg.error().str())
                    continue
                
                try:
                    raw_value = msg.value().decode("utf-8")
                    envelope = json.loads(raw_value)
                    key = envelope.get("key", msg.key().decode("utf-8") if msg.key() else "unknown")
                    payload = envelope.get("payload", {})
                    
                    logger.info("Processing Kafka message", topic=self.topic, key=key)
                    self.process_message(key=key, payload=payload)
                    
                    # Commit offset after successful processing
                    self.consumer.commit(asynchronous=False)
                    logger.debug("Committed offset", topic=self.topic, partition=msg.partition(), offset=msg.offset())
                    
                except json.JSONDecodeError as e:
                    logger.error("Failed to decode Kafka message JSON", error=str(e), raw=str(msg.value()))
                    # Send to DLQ and commit
                    try:
                        from kafka.producer import publish_message
                        publish_message(
                            topic=f"{self.topic}-dlq",
                            key=msg.key().decode("utf-8") if msg.key() else "unknown",
                            payload={"error": "JSONDecodeError", "raw_message": str(msg.value())}
                        )
                        self.consumer.commit(asynchronous=False)
                        logger.info("Sent corrupt JSON message to DLQ and committed offset", topic=self.topic)
                    except Exception as dlq_err:
                        logger.error("Failed to write to DLQ", error=str(dlq_err))
                except Exception as e:
                    msg_key = key if 'key' in locals() else "unknown"
                    msg_payload = payload if 'payload' in locals() else {}
                    logger.error("Failed to process Kafka message", error=str(e), key=msg_key)
                    # Send to DLQ and commit to prevent consumer blocking
                    try:
                        from kafka.producer import publish_message
                        publish_message(
                            topic=f"{self.topic}-dlq",
                            key=msg_key,
                            payload={"error": str(e), "original_payload": msg_payload}
                        )
                        self.consumer.commit(asynchronous=False)
                        logger.info("Sent failed message to DLQ and committed offset", topic=self.topic, key=msg_key)
                    except Exception as dlq_err:
                        logger.error("Failed to write to DLQ", error=str(dlq_err))
                    
        finally:
            logger.info("Closing Kafka consumer", topic=self.topic)
            self.consumer.close()
