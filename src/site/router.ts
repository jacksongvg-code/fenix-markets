import { useEffect, useState } from "react";

export type Route = "home" | "desk" | "macro" | "mercados" | "agente";

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, "").split(/[?#]/)[0];
  if (h === "desk") return "desk";
  if (h === "macro") return "macro";
  if (h === "mercados") return "mercados";
  if (h === "agente") return "agente";
  return "home";
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}

export const href = (r: Route) => (r === "home" ? "#/" : `#/${r}`);

export function scrollToId(id: string) {
  if (window.location.hash.replace(/^#\/?/, "") !== "") {
    window.location.hash = "#/";
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }), 60);
  } else {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }
}
