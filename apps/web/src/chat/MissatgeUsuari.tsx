import { motion } from 'motion/react';

export function MissatgeUsuari({ text }: { text: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="flex justify-end"
    >
      <div className="max-w-[78%] rounded-[20px] rounded-br-md bg-[var(--bg-user-bubble)] px-4 py-3 text-sm font-medium leading-relaxed text-[var(--text-primary)]">
        {text}
      </div>
    </motion.div>
  );
}
