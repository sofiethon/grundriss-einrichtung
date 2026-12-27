"use client";

import { Component, type ReactNode } from "react";

// Fängt Fehler beim Laden der 3D-Ansicht ab (z. B. keine Verbindung), damit die Seite nicht leer wird.
export default class Fehlergrenze extends Component<{ fallback: ReactNode; children: ReactNode }, { fehler: boolean }> {
  state = { fehler: false };
  static getDerivedStateFromError() {
    return { fehler: true };
  }
  render() {
    return this.state.fehler ? this.props.fallback : this.props.children;
  }
}
