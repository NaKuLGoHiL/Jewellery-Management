// Re-mounts on every navigation: a short, quiet fade between storefront pages.
export default function ShopTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-fade-in [animation-duration:0.35s]">{children}</div>;
}
