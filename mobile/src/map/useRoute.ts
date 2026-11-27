import { useEffect, useRef, useState } from "react";
import { distanceMeters, distanceToPolylineM, type LngLat } from "./geo";
import { getRoute, onRoadGraphChange, type Route } from "./route";

const OFF_ROUTE_M = 40; // left the drawn line: find a new route
const PROGRESS_M = 200; // moved along it: refresh so the distance stays current

type R = ReturnType<typeof getRoute>;

/**
 * Route from the user to the place. Recomputed only when the user strays
 * more than 40 m from the drawn line, has moved 200 m since the last one,
 * or the target / road graph changes. Deferred a tick so panning stays smooth.
 */
export function useRoute(from: LngLat | null, to: LngLat): R | null {
  const [route, setRoute] = useState<R | null>(null);
  const last = useRef<{ from: LngLat; to: LngLat } | null>(null);
  const drawn = useRef<LngLat[] | null>(null);
  const mounted = useRef(true);
  const [graphVersion, setGraphVersion] = useState(0);

  useEffect(() => {
    mounted.current = true;
    const off = onRoadGraphChange(() => {
      last.current = null;
      setGraphVersion((v) => v + 1);
    });
    return () => {
      mounted.current = false;
      off();
    };
  }, []);

  const fromLng = from?.[0];
  const fromLat = from?.[1];
  useEffect(() => {
    if (fromLng === undefined || fromLat === undefined) {
      last.current = null;
      drawn.current = null;
      setRoute(null);
      return;
    }
    const f: LngLat = [fromLng, fromLat];
    const l = last.current;
    const sameTarget = l && l.to[0] === to[0] && l.to[1] === to[1];
    if (sameTarget) {
      const onRoute = !drawn.current || distanceToPolylineM(f, drawn.current) <= OFF_ROUTE_M;
      if (onRoute && distanceMeters(l.from, f) <= PROGRESS_M) return;
    }
    last.current = { from: f, to };
    // Deferred a tick so a GPS update never blocks the frame that delivers it.
    setTimeout(() => {
      if (!mounted.current || last.current?.from !== f) return;
      const r = getRoute(f, to);
      // A straight-line fallback isn't a path to follow: only refresh it every 200 m.
      drawn.current = r.byRoad ? r.coordinates : null;
      setRoute(r);
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromLng, fromLat, to[0], to[1], graphVersion]);

  return route;
}
