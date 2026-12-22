// Ref for a bottom action bar that is pinned to the screen on small layouts.
// While the bar is position: fixed it publishes its height as
// --sticky-action-bar, which globals.css uses to pad the page and the floating
// support button uses to sit above the bar.

const PROPERTY = "--sticky-action-bar";

export function stickyActionBarRef(element: HTMLElement | null) {
  if (!element) return;
  const root = document.documentElement;

  const update = () => {
    if (getComputedStyle(element).position === "fixed") {
      root.style.setProperty(PROPERTY, `${element.offsetHeight}px`);
    } else {
      root.style.removeProperty(PROPERTY);
    }
  };

  update();
  const observer = new ResizeObserver(update);
  observer.observe(element);
  window.addEventListener("resize", update);

  return () => {
    observer.disconnect();
    window.removeEventListener("resize", update);
    root.style.removeProperty(PROPERTY);
  };
}
