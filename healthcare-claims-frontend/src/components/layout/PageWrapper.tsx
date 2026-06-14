import * as React from "react";
import { motion } from "framer-motion";

export interface PageWrapperProps {
  children: React.ReactNode;
}

export default function PageWrapper({ children }: PageWrapperProps) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="p-6 max-w-7xl mx-auto w-full flex-1"
    >
      {children}
    </motion.main>
  );
}
