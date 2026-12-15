import { useWindowDimensions } from "react-native";

// Reusable hook for managing responsive layouts across screen sizes.
export function useLayout() {
  // Retrieve the current window width and respond to dimension changes.
  const { width } = useWindowDimensions();

  return {
    width,

    // Determine desktop and tablet layouts using predefined breakpoints.
    wide: width >= 900,
    tablet: width >= 620,

    // Dynamically adjust grid columns according to available screen width.
    columns: width >= 1060 ? 4 : width >= 720 ? 3 : width >= 350 ? 2 : 1,
  };
}