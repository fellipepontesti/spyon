import { useEffect } from "react"
import { View, ActivityIndicator, StyleSheet } from "react-native"
import { router, useSegments, usePathname } from "expo-router"
import { useUserStore } from "@spyon/store/useUserStore"

/**
 * AuthGuard — Protege todas as rotas que exigem autenticação.
 *
 * Rotas públicas (acessíveis sem login): apenas "/"  (index)
 * Todas as demais rotas requerem que o usuário esteja logado.
 *
 * Se o usuário não estiver logado, é redirecionado para "/" com
 * os parâmetros da URL atual preservados via query string "redirect".
 */

const ROTAS_PUBLICAS = ["/"]

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const isHydrated = useUserStore((state) => state.isHydrated)
  const nome = useUserStore((state) => state.nome)
  const pathname = usePathname()

  const isPublica = ROTAS_PUBLICAS.includes(pathname)
  const isLogado = !!nome

  useEffect(() => {
    if (!isHydrated) return // Aguarda o AsyncStorage carregar

    if (!isLogado && !isPublica) {
      // Monta o redirect preservando a rota atual + query params
      let redirectUrl = pathname
      if (typeof window !== "undefined" && window.location?.search) {
        redirectUrl = pathname + window.location.search
      }

      router.replace({
        pathname: "/",
        params: { redirect: redirectUrl },
      })
    }
  }, [isHydrated, isLogado, pathname, isPublica])

  // Enquanto o storage não terminou de carregar, mostra um loading
  if (!isHydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#159947" />
      </View>
    )
  }

  // Usuário não logado tentando acessar rota protegida:
  // retorna null enquanto o redirect acontece (evita flash de conteúdo)
  if (!isLogado && !isPublica) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#159947" />
      </View>
    )
  }

  return <>{children}</>
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: "#0A110D",
    justifyContent: "center",
    alignItems: "center",
  },
})
