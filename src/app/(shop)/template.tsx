// Re-mounts on every navigation, so each storefront page blurs into focus.
export default function ShopTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-blur-in">{children}</div>;
}
