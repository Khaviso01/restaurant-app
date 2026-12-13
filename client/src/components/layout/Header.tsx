import { Menu as MenuIcon, Search, ShoppingBag } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLayout } from "../../hooks/useLayout";
import { s } from "../../theme/styles";
import { color } from "../../theme/tokens";
import { User } from "../../types/models";
import { Navigate } from "../../types/navigation";
import { Button } from "../common/Button";
import { Link } from "../common/Link";
import { T } from "../common/Typography";
import { Logo } from "./Logo";

// consistent desktop and mobile header navigation.
const navItems = ["Home", "Menu"];

// Render header with typed properties.
export const styles = StyleSheet.create({
  iconButton: {
    height: 40,
    width: 40,
    backgroundColor: "#fff",
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  count: {
    position: "absolute",
    top: -4,
    right: -3,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 3,
    borderRadius: 10,
    backgroundColor: color.ink,
    justifyContent: "center",
    alignItems: "center",
  },
});