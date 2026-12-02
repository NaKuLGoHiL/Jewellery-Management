// Re-mounts on every navigation, so each ERP screen slides in gently.
export default function ErpTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-blur-in" style={{ animationDuration: "0.5s" }}>{children}</div>;
}
