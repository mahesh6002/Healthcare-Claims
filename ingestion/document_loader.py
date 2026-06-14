import os
import tempfile
from datetime import datetime, timezone
from typing import List, Union
from langchain_core.documents import Document
from langchain_community.document_loaders import PyPDFLoader, TextLoader
import structlog

logger = structlog.get_logger()

def load_document(file_source: Union[str, bytes], original_filename: str, claim_id: str) -> List[Document]:
    """
    Loads a document from a file path or bytes object.
    Supports PDF, DOCX, and TXT files.
    Enriches each Document's metadata with source, file_type, ingested_at, and claim_id.
    """
    ext = os.path.splitext(original_filename.lower())[1]
    if ext not in [".pdf", ".docx", ".txt"]:
        logger.error("Unsupported file extension", filename=original_filename, extension=ext)
        raise ValueError(f"Unsupported file type: {ext}")
    
    temp_file_path = None
    if isinstance(file_source, bytes):
        temp_dir = tempfile.gettempdir()
        temp_file_path = os.path.join(temp_dir, f"temp_{claim_id}{ext}")
        with open(temp_file_path, "wb") as f:
            f.write(file_source)
        path_to_load = temp_file_path
        logger.debug("Wrote file bytes to temporary path", temp_path=temp_file_path)
    else:
        path_to_load = file_source

    try:
        logger.info("Loading document", path=path_to_load, ext=ext, claim_id=claim_id)
        if ext == ".pdf":
            loader = PyPDFLoader(path_to_load)
            docs = loader.load()
        elif ext == ".docx":
            # Using python-docx directly to avoid docx2txt library conflicts
            import docx
            doc = docx.Document(path_to_load)
            full_text = "\n".join([p.text for p in doc.paragraphs if p.text.strip()])
            docs = [Document(page_content=full_text)]
        else:
            loader = TextLoader(path_to_load, encoding="utf-8")
            docs = loader.load()
        
        ingested_at = datetime.now(timezone.utc).isoformat()
        for doc in docs:
            doc.metadata["source"] = original_filename
            doc.metadata["file_type"] = ext[1:]  # strip the leading dot
            doc.metadata["ingested_at"] = ingested_at
            doc.metadata["claim_id"] = claim_id
            
        logger.info("Successfully loaded document", page_count=len(docs), claim_id=claim_id)
        return docs
    except Exception as e:
        logger.error("Failed to load document", path=path_to_load, claim_id=claim_id, error=str(e))
        raise e
    finally:
        if temp_file_path and os.path.exists(temp_file_path):
            try:
                os.remove(temp_file_path)
                logger.debug("Cleaned up temporary file", temp_path=temp_file_path)
            except Exception as e:
                logger.warning("Failed to clean up temporary file", temp_path=temp_file_path, error=str(e))
