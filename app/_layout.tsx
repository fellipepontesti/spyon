import { PlayerProvider } from "@spyon/context/playerContext"
import { SalaProvider } from "@spyon/context/salaContext"
import { ThemeProvider } from "@spyon/context/themeContext"
import { VoiceProvider } from "@spyon/context/VoiceContext"
import { AuthGuard } from "@spyon/components/AuthGuard"
import { Stack } from "expo-router"

export default function Layout() {
  return (
    <ThemeProvider>
      <PlayerProvider>
        <SalaProvider>
          <VoiceProvider>
            <AuthGuard>
              <Stack screenOptions={{ headerShown: false, gestureEnabled: false }} />
            </AuthGuard>
          </VoiceProvider>
        </SalaProvider>
      </PlayerProvider>
    </ThemeProvider>
  )
}
