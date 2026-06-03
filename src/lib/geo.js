/* Worldle+ silhouette renderer — d3-geo + topojson + world-atlas.
   Exposes getSilhouette(numericId, size) -> Promise<{d, size}>.
   Each country is fit to its own box so the outline fills the frame. */
import { geoMercator, geoPath } from "d3-geo";
import { feature } from "topojson-client";

let _featuresPromise = null;

function loadFeatures() {
  if (_featuresPromise) return _featuresPromise;
  _featuresPromise = fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json")
    .then((r) => r.json())
    .then((world) => {
      const fc = feature(world, world.objects.countries);
      const map = {};
      for (const f of fc.features) map[String(f.id)] = f;
      return map;
    });
  return _featuresPromise;
}

export async function getSilhouette(numericId, size = 320) {
  const features = await loadFeatures();
  const feat = features[String(numericId)] || features[String(Number(numericId))];
  if (!feat) return null;
  const pad = size * 0.08;
  const projection = geoMercator().fitExtent(
    [[pad, pad], [size - pad, size - pad]],
    feat
  );
  const path = geoPath(projection);
  const d = path(feat);
  return { d, size };
}
