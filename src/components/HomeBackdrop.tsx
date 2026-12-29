/**
 * Pure-CSS 3D ambient backdrop for the Home screen.
 * Layered glossy orbs, orbital rings and a soft depth grid —
 * zero external requests, GPU-composited, reduced-motion aware.
 */
export function HomeBackdrop() {
  return (
    <div className="home-backdrop" aria-hidden="true">
      <div className="home-backdrop__mesh" />
      <div className="home-backdrop__grid" />
      <div className="home-backdrop__ring home-backdrop__ring--one" />
      <div className="home-backdrop__orb home-backdrop__orb--main">
        <span className="home-backdrop__specular" />
        <span className="home-backdrop__caustic" />
      </div>
      <div className="home-backdrop__ring home-backdrop__ring--two" />
      <div className="home-backdrop__orb home-backdrop__orb--small" />
      <div className="home-backdrop__orb home-backdrop__orb--deep" />
    </div>
  )
}
