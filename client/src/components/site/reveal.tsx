"use client";
import { motion } from "motion/react";
import type { ReactNode } from "react";

export const Reveal = ({ children, className }: { children: ReactNode; className?: string }) => (
  <motion.div className={className} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.45, ease: "easeOut" }}>
    {children}
  </motion.div>
);
