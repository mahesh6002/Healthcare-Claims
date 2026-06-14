from typing import List
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
import structlog

logger = structlog.get_logger()

def split_documents(documents: List[Document], chunk_size: int = 500, chunk_overlap: int = 50) -> List[Document]:
    """
    Splits a list of Documents into chunks using RecursiveCharacterTextSplitter.
    Preserves all metadata from parent document and appends chunk_index and chunk_total.
    """
    logger.info("Starting document splitting", document_count=len(documents), chunk_size=chunk_size, chunk_overlap=chunk_overlap)
    
    # We use a character-based splitter representing tokens (1 token ≈ 4 characters in English)
    # This prevents dependency issues on external encoders.
    char_chunk_size = chunk_size * 4
    char_chunk_overlap = chunk_overlap * 4
    
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=char_chunk_size,
        chunk_overlap=char_chunk_overlap,
        length_function=len
    )
    
    split_docs = []
    
    for idx, doc in enumerate(documents):
        doc_chunks = splitter.split_documents([doc])
        chunk_total = len(doc_chunks)
        
        for chunk_idx, chunk in enumerate(doc_chunks):
            # Shallow copy metadata and add chunk stats
            new_metadata = doc.metadata.copy()
            new_metadata["chunk_index"] = chunk_idx
            new_metadata["chunk_total"] = chunk_total
            chunk.metadata = new_metadata
            split_docs.append(chunk)
            
    logger.info("Document splitting completed", total_chunks=len(split_docs))
    return split_docs
