import type { ColorValue } from "react-native";
import Svg, { Circle, Path, Polyline, Rect } from "react-native-svg";

import { colors } from "@/constants/theme";

export type IconName =
  | "home"
  | "bookmark"
  | "bookmark-filled"
  | "user"
  | "trending-up"
  | "calendar"
  | "map-pin"
  | "ticket"
  | "external-link"
  | "check"
  | "chevron-left"
  | "chevron-right"
  | "chevron-down"
  | "locate"
  | "graduation-cap"
  | "briefcase"
  | "compass"
  | "users"
  | "search"
  | "x"
  | "sparkles"
  | "tree"
  | "sliders"
  | "image"
  | "grid"
  | "columns"
  | "plus"
  | "refresh"
  | "trash"
  | "share"
  | "star";

type Props = { name: IconName; size?: number; color?: ColorValue; strokeWidth?: number };

export function Icon({ name, size = 20, color = colors.ink, strokeWidth = 1.5 }: Props) {
  const p = { stroke: color, strokeWidth, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "home" && <Path {...p} d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />}
      {name === "bookmark" && <Path {...p} d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />}
      {name === "bookmark-filled" && <Path {...p} fill={color} d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />}
      {name === "share" && <Path {...p} d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" />}
      {name === "star" && <Path {...p} d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />}
      {name === "user" && (
        <>
          <Circle {...p} cx={12} cy={8} r={4} />
          <Path {...p} d="M4 21a8 8 0 0 1 16 0" />
        </>
      )}
      {name === "trending-up" && (
        <>
          <Polyline {...p} points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <Polyline {...p} points="16 7 22 7 22 13" />
        </>
      )}
      {name === "calendar" && (
        <>
          <Rect {...p} x={3} y={4} width={18} height={18} rx={2} />
          <Path {...p} d="M16 2v4M8 2v4M3 10h18" />
        </>
      )}
      {name === "map-pin" && (
        <>
          <Path {...p} d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" />
          <Circle {...p} cx={12} cy={10} r={3} />
        </>
      )}
      {name === "ticket" && (
        <Path {...p} d="M2 9a3 3 0 0 0 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 0 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2zM13 5v2M13 17v2M13 11v2" />
      )}
      {name === "external-link" && <Path {...p} d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />}
      {name === "check" && <Polyline {...p} points="20 6 9 17 4 12" />}
      {name === "plus" && <Path {...p} d="M12 5v14M5 12h14" />}
      {name === "refresh" && <Path {...p} d="M21 12a9 9 0 0 1-15.5 6.2M3 12a9 9 0 0 1 15.5-6.2M21 4v5h-5M3 20v-5h5" />}
      {name === "trash" && <Path {...p} d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />}
      {name === "chevron-left" && <Polyline {...p} points="15 18 9 12 15 6" />}
      {name === "chevron-right" && <Polyline {...p} points="9 18 15 12 9 6" />}
      {name === "chevron-down" && <Polyline {...p} points="6 9 12 15 18 9" />}
      {name === "locate" && (
        <>
          <Circle {...p} cx={12} cy={12} r={7} />
          <Circle {...p} cx={12} cy={12} r={3} />
          <Path {...p} d="M12 2v3M12 19v3M2 12h3M19 12h3" />
        </>
      )}
      {name === "graduation-cap" && <Path {...p} d="M22 10 12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5" />}
      {name === "briefcase" && (
        <>
          <Rect {...p} x={2} y={7} width={20} height={14} rx={2} />
          <Path {...p} d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20" />
        </>
      )}
      {name === "compass" && (
        <>
          <Circle {...p} cx={12} cy={12} r={10} />
          <Path {...p} d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3z" />
        </>
      )}
      {name === "users" && (
        <>
          <Circle {...p} cx={9} cy={8} r={4} />
          <Path {...p} d="M1 21a8 8 0 0 1 16 0M16 4a4 4 0 0 1 0 8M23 21a8 8 0 0 0-5-7.4" />
        </>
      )}
      {name === "search" && (
        <>
          <Circle {...p} cx={11} cy={11} r={7} />
          <Path {...p} d="m21 21-4.3-4.3" />
        </>
      )}
      {name === "x" && <Path {...p} d="M18 6 6 18M6 6l12 12" />}
      {name === "sparkles" && <Path {...p} d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8zM5 2l.6 1.4L7 4l-1.4.6L5 6l-.6-1.4L3 4l1.4-.6z" />}
      {name === "sliders" && <Path {...p} d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4" />}
      {name === "image" && (
        <>
          <Rect {...p} x={3} y={3} width={18} height={18} rx={2} />
          <Circle {...p} cx={9} cy={9} r={2} />
          <Path {...p} d="m21 15-5-5L5 21" />
        </>
      )}
      {name === "grid" && <Path {...p} d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18" />}
      {name === "columns" && <Path {...p} d="M3 4h18v16H3zM9 4v16M15 4v16" />}
      {name === "tree" && <Path {...p} d="M12 2 5 11h3l-4 6h6v5h4v-5h6l-4-6h3z" />}
    </Svg>
  );
}
