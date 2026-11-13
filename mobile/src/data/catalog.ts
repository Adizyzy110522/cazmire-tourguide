import type { ComponentProps } from "react";
import type { MaterialCommunityIcons } from "@expo/vector-icons";

export type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

// The fixed set of amenities. The admin panel will let you tick these per place,
// and the app shows each one with its icon.
export type AmenityKey =
  | "wifi"
  | "restrooms"
  | "parking"
  | "pool"
  | "cottages"
  | "shower"
  | "aircon"
  | "videoke"
  | "pets"
  | "charging";

export const amenityCatalog: Record<
  AmenityKey,
  { label: string; icon: IconName }
> = {
  wifi: { label: "Wi-Fi", icon: "wifi" },
  restrooms: { label: "Restrooms", icon: "toilet" },
  parking: { label: "Parking", icon: "parking" },
  pool: { label: "Swimming pool", icon: "pool" },
  cottages: { label: "Cottages", icon: "tent" },
  shower: { label: "Showers", icon: "shower" },
  aircon: { label: "Air-conditioned", icon: "air-conditioner" },
  videoke: { label: "Videoke", icon: "microphone-variant" },
  pets: { label: "Pet friendly", icon: "paw" },
  charging: { label: "Charging", icon: "power-plug-outline" },
};

// Nature icon for nature spots, building icon for everything else
export const typeIcon = (category: string): IconName =>
  category === "Nature Spot" ? "leaf" : "office-building-outline";
