import { Platform } from "react-native"

const APP_SCHEME = "myapp"

export const criarLinkConviteSala = (codigo: string) => {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `${window.location.origin}/buscarSala?codigo=${encodeURIComponent(codigo)}`
  }
  return `${APP_SCHEME}://buscarSala?codigo=${encodeURIComponent(codigo)}`
}

