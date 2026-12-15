import { useWindowDimensions } from "react-native";

// Derive desktop, tablet and grid layout breakpoints from the current viewport.
export function useLayout() {
  const { width } = useWindowDimensions();
  return {
    width,
    wide: width >= 900,
    tablet: width >= 620,
    columns: width >= 1060 ? 4 : width >= 720 ? 3 : width >= 350 ? 2 : 1,
  };
}
