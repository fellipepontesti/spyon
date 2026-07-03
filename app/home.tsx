import { View, Text, TouchableOpacity, StyleSheet } from "react-native"
import { useEffect, useState } from "react"
import { FontAwesome } from "@expo/vector-icons"
import { socket } from "@spyon/services/socket"
import { Href, router } from "expo-router"
import { usePlayer } from "@spyon/context/playerContext"
import { useTheme } from "@spyon/context/themeContext"
import { darkTheme, lightTheme } from "@spyon/styles/theme"
import { useUserStore } from "@spyon/store/useUserStore"

export default function Home() {
  const { player } = usePlayer()
  const [conectado, setConectado] = useState(false)
  const { theme, mudarTema } = useTheme()
  const styles = theme === "dark" ? darkTheme : lightTheme
  const localStyles = createLocalStyles(theme)

  const logout = useUserStore((state) => state.logout)
  const tipoLogin = useUserStore((state) => state.tipoLogin)
  const vitoriasImpostor = useUserStore((state) => state.vitoriasImpostor)
  const vitoriasComuns = useUserStore((state) => state.vitoriasComuns)
  const quantidadeLogins = useUserStore((state) => state.quantidadeLogins)
  const quantidadePartidas = useUserStore((state) => state.quantidadePartidas)

  useEffect(() => {
    const atualizarStatus = () => {
      setConectado(socket.connected)
    }

    socket.on("connect", atualizarStatus)
    socket.on("disconnect", atualizarStatus)

    atualizarStatus()

    return () => {
      socket.off("connect", atualizarStatus)
      socket.off("disconnect", atualizarStatus)
    }
  }, [])

  return (
    <View style={styles.container}>
      <View style={localStyles.header}>
        <Text style={styles.title}>Olá, {player.nome}</Text>
        {tipoLogin && (
          <View style={[localStyles.badge, tipoLogin === "google" ? localStyles.badgeGoogle : localStyles.badgeGuest]}>
            <FontAwesome
              name={tipoLogin === "google" ? "google" : "user"}
              size={11}
              color={tipoLogin === "google" ? "#000" : "#FFF"}
              style={{ marginRight: 4 }}
            />
            <Text style={[localStyles.badgeText, tipoLogin === "google" ? { color: "#000" } : { color: "#FFF" }]}>
              {tipoLogin === "google" ? "Google" : "Convidado"}
            </Text>
          </View>
        )}
      </View>

      <View style={localStyles.statusBadgeContainer}>
        <View style={[localStyles.statusDot, conectado ? localStyles.statusDotOnline : localStyles.statusDotOffline]} />
        <Text style={localStyles.statusBadgeText}>
          {conectado ? "Servidor Conectado" : "Servidor Desconectado"}
        </Text>
      </View>

      {tipoLogin !== null && (
        <View style={localStyles.statsContainer}>
          <Text style={localStyles.statsTitle}>📊 Estatísticas</Text>
          <View style={localStyles.statsGrid}>
            <View style={localStyles.statsCard}>
              <Text style={localStyles.statsIcon}>🕵️‍♂️</Text>
              <Text style={localStyles.statsValue}>{vitoriasImpostor}</Text>
              <Text style={localStyles.statsLabel}>Vitórias Espião</Text>
            </View>
            <View style={localStyles.statsCard}>
              <Text style={localStyles.statsIcon}>👥</Text>
              <Text style={localStyles.statsValue}>{vitoriasComuns}</Text>
              <Text style={localStyles.statsLabel}>Vitórias Comum</Text>
            </View>
            <View style={localStyles.statsCard}>
              <Text style={localStyles.statsIcon}>🎮</Text>
              <Text style={localStyles.statsValue}>{quantidadePartidas}</Text>
              <Text style={localStyles.statsLabel}>Partidas</Text>
            </View>
            <View style={localStyles.statsCard}>
              <Text style={localStyles.statsIcon}>🔑</Text>
              <Text style={localStyles.statsValue}>{quantidadeLogins}</Text>
              <Text style={localStyles.statsLabel}>Logins</Text>
            </View>
          </View>
        </View>
      )}


      <TouchableOpacity
        onPress={() => router.push("/criacaoSala" as Href)}
        style={styles.button}
      >
        <Text style={styles.buttonText}>Criar sala</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => router.push("/buscarSala" as Href)}
        style={styles.button}
      >
        <Text style={styles.buttonText}>Buscar jogo</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => {
          socket.emit('listarSalas', {page: 1})
          router.replace("/listaDeSalas" as Href)
        }}
        style={styles.button}
      >
        <Text style={styles.buttonText}>Lista de salas</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => router.push("/amigos" as Href)}
        style={styles.button}
      >
        <Text style={styles.buttonText}>Amigos</Text>
      </TouchableOpacity>


      <TouchableOpacity
        style={styles.redButton}
        onPress={() => {
          logout()
          router.replace("/" as Href)
        }}
      >
        <Text style={[styles.buttonText, { color: "#FFF" }]}>Sair da Conta</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.themeButton} onPress={mudarTema}>
        <FontAwesome
          name={theme === "dark" ? "sun-o" : "moon-o"}
          style={styles.themeIcon}
        />
      </TouchableOpacity>
    </View>
  )
}

const createLocalStyles = (theme: "light" | "dark") => {
  const isDark = theme === "dark"
  const border = isDark ? "#294032" : "#D4E2D7"
  const text = isDark ? "#F4F7F2" : "#101A13"
  const muted = isDark ? "#B7C4BA" : "#526257"

  return StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      marginBottom: 6,
    },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 4,
      paddingHorizontal: 8,
      borderRadius: 12,
      borderWidth: 1,
    },
    badgeGoogle: {
      backgroundColor: "#FFFFFF",
      borderColor: "#D4E2D7",
    },
    badgeGuest: {
      backgroundColor: "#68736B",
      borderColor: "#68736B",
    },
    badgeText: {
      fontSize: 11,
      fontWeight: "700",
    },
    statsContainer: {
      width: "100%",
      maxWidth: 420,
      backgroundColor: isDark ? "#0F1712" : "#F4FBF6",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: border,
      padding: 14,
      marginBottom: 16,
      alignItems: "center",
    },
    statsTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: text,
      marginBottom: 10,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    statsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      width: "100%",
      gap: 8,
      justifyContent: "center",
    },
    statsCard: {
      width: "47%",
      minWidth: 88,
      backgroundColor: isDark ? "#17211A" : "#FFFFFF",
      borderRadius: 8,
      borderWidth: 1,
      borderColor: border,
      paddingVertical: 8,
      paddingHorizontal: 4,
      alignItems: "center",
    },
    statsIcon: {
      fontSize: 16,
      marginBottom: 2,
    },
    statsValue: {
      fontSize: 15,
      fontWeight: "800",
      color: isDark ? "#2DD36F" : "#159947",
    },
    statsLabel: {
      fontSize: 9,
      fontWeight: "700",
      color: muted,
      marginTop: 2,
      textAlign: "center",
    },
    statusBadgeContainer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: isDark ? "#121A15" : "#F0F4F1",
      borderRadius: 12,
      paddingVertical: 4,
      paddingHorizontal: 10,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: border,
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    statusDotOnline: {
      backgroundColor: "#2ecc71",
    },
    statusDotOffline: {
      backgroundColor: "#e74c3c",
    },
    statusBadgeText: {
      fontSize: 10,
      fontWeight: "700",
      color: muted,
    },
  })
}
