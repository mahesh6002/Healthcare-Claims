import json
from confluent_kafka import Producer as ConfluentProducer
from config.settings import settings
import structlog

logger = structlog.get_logger()

def _delivery_report(err, msg):
    """
    Callback invoked by confluent_kafka for each message delivery result.
    """
    if err is not None:
        logger.error("Kafka message delivery failed", error=str(err), topic=msg.topic())
    else:
        logger.debug("Kafka message delivered", topic=msg.topic(), partition=msg.partition(), offset=msg.offset())

def create_producer() -> ConfluentProducer:
    """
    Creates and returns a configured confluent_kafka Producer.
    """
    config = {
        "bootstrap.servers": settings.kafka_bootstrap_servers
    }
    
    # Add SASL authentication if credentials are provided
    if settings.kafka_username and settings.kafka_password:
        config.update({
            "security.protocol": "SASL_SSL",
            "sasl.mechanisms": "PLAIN",
            "sasl.username": settings.kafka_username,
            "sasl.password": settings.kafka_password.get_secret_value()
        })
    
    return ConfluentProducer(config)

def publish_message(topic: str, key: str, payload: dict):
    """
    Publishes a JSON-encoded message to a Kafka topic with an envelope metadata wrapper.
    
    Args:
        topic: Kafka topic name.
        key: Message key (typically claim_id for partitioning).
        payload: Dictionary of message data to serialize as JSON.
    """
    producer = create_producer()
    
    envelope = {
        "key": key,
        "payload": payload
    }
    
    try:
        producer.produce(
            topic=topic,
            key=key,
            value=json.dumps(envelope).encode("utf-8"),
            callback=_delivery_report
        )
        producer.flush(timeout=5.0)
        logger.info("Published message to Kafka", topic=topic, key=key)
    except Exception as e:
        logger.error("Failed to publish message to Kafka", topic=topic, key=key, error=str(e))
        raise e
