export function HeroBackdrop() {
  return (
    <>
      <picture className="hp-hero-bg" aria-hidden="true">
        <source type="image/webp" srcSet="/assets/hp-banner.webp" />
        <img src="/assets/hp-banner-opt.jpg" alt="" decoding="async" />
      </picture>
      <div className="hp-hero-overlay" aria-hidden="true" />
    </>
  );
}
