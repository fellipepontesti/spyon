import { Href, router, useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import {
  Text,
  View,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Platform,
} from "react-native"
import { useUserStore } from "@spyon/store/useUserStore"
import { useTheme } from "@spyon/context/themeContext"
import { darkTheme, lightTheme } from "@spyon/styles/theme"
import { socket, testarConexao } from "@spyon/services/socket"
import { FontAwesome } from "@expo/vector-icons"
import { auth, isConfigured } from "../services/firebase"
import {
  signInWithPopup,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
} from "firebase/auth"

export default function Index() {
  const { theme, mudarTema } = useTheme()
  const styles = theme === "dark" ? darkTheme : lightTheme
  const localStyles = createLocalStyles(theme)

  const params = useLocalSearchParams<{ redirect?: string }>()
  const redirectUrl = params.redirect

  const userNome = useUserStore((state) => state.nome)
  const setUser = useUserStore((state) => state.setUser)

  const [modoAuth, setModoAuth] = useState<"login" | "cadastro" | "verificacaoEmail">("login")
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [confirmaSenha, setConfirmaSenha] = useState("")
  const [erroAuth, setErroAuth] = useState("")
  const [loadingGoogle, setLoadingGoogle] = useState(false)
  const [loadingAuth, setLoadingAuth] = useState(false)
  const [authUsuarioFirebase, setAuthUsuarioFirebase] = useState<any>(null)
  const [tipoLoginAtual, setTipoLoginAtual] = useState<"google" | "email" | null>(null)

  const [nicknameGoogle, setNicknameGoogle] = useState("")
  const [showNicknameModal, setShowNicknameModal] = useState(false)
  const [connectionStatus, setConnectionStatus] = useState("Aguardando teste de conexão")

  // Se já está logado, redireciona para o destino correto
  useEffect(() => {
    if (userNome) {
      setTimeout(() => {
        navegarAposLogin()
      }, 100)
    }
  }, [userNome])

  useEffect(() => {
    const handleConnect = () => setConnectionStatus("Socket conectado")
    const handleDisconnect = () => setConnectionStatus("Socket desconectado")
    const handleTesteConexaoResult = (data: { message: string }) =>
      setConnectionStatus(data.message)

    socket.on("connect", handleConnect)
    socket.on("disconnect", handleDisconnect)
    socket.on("testeConexaoResult", handleTesteConexaoResult)
    setConnectionStatus(socket.connected ? "Socket conectado" : "Socket desconectado")

    return () => {
      socket.off("connect", handleConnect)
      socket.off("disconnect", handleDisconnect)
      socket.off("testeConexaoResult", handleTesteConexaoResult)
    }
  }, [])

  /** Navega para a rota de redirect (se houver) ou para /home */
  const navegarAposLogin = () => {
    if (redirectUrl) {
      const [redirectPath, queryString] = redirectUrl.split("?")
      if (queryString) {
        const queryParams = Object.fromEntries(new URLSearchParams(queryString))
        router.replace({ pathname: redirectPath as any, params: queryParams })
      } else {
        router.replace(redirectPath as any)
      }
    } else {
      router.replace("/home" as Href)
    }
  }

  const traduzirErroFirebase = (code: string) => {
    switch (code) {
      case "auth/invalid-email":
        return "E-mail inválido."
      case "auth/user-disabled":
        return "Este usuário foi desabilitado."
      case "auth/user-not-found":
        return "Usuário não encontrado com este e-mail."
      case "auth/wrong-password":
        return "Senha incorreta."
      case "auth/email-already-in-use":
        return "Este e-mail já está em uso."
      case "auth/weak-password":
        return "A senha deve ter pelo menos 6 caracteres."
      case "auth/invalid-credential":
        return "E-mail ou senha incorretos."
      default:
        return "Ocorreu um erro. Verifique sua conexão e tente novamente."
    }
  }

  const logarComGoogle = async () => {
    setLoadingGoogle(true)
    setErroAuth("")

    if (!isConfigured) {
      // Modo Demonstração (Sem Firebase configurado no .env)
      setTimeout(() => {
        setLoadingGoogle(false)
        const demoUser = { uid: "demo-google-123", email: "demo.spyon@gmail.com", displayName: "Fellipe Pontes" }
        setAuthUsuarioFirebase(demoUser)
        setNicknameGoogle("Fellipe Pontes")
        setShowNicknameModal(true)
      }, 1200)
      return
    }

    try {
      const provider = new GoogleAuthProvider()
      let userCredential

      if (Platform.OS === "web") {
        userCredential = await signInWithPopup(auth!, provider)
      } else {
        throw new Error("Login Google nativo requer build configurada. Acesse na versão Web ou use E-mail e Senha no Mobile!")
      }

      const firebaseUser = userCredential.user
      setAuthUsuarioFirebase(firebaseUser)
      await verificarUsernameEProsseguir(firebaseUser, "google")
    } catch (error: any) {
      console.error("Erro no Login com Google:", error)
      setErroAuth(error.message || "Erro ao conectar com a conta do Google.")
    } finally {
      setLoadingGoogle(false)
    }
  }

  const logarComEmail = async () => {
    const emailLimpo = email.trim()
    const senhaLimpa = senha.trim()

    if (!emailLimpo || !senhaLimpa) {
      setErroAuth("Preencha todos os campos para fazer login.")
      return
    }

    setLoadingAuth(true)
    setErroAuth("")

    if (!isConfigured) {
      // Modo Demonstração (Sem Firebase)
      setTimeout(() => {
        setLoadingAuth(false)
        const demoUser = { uid: "demo-email-123", email: emailLimpo, emailVerified: false }
        setAuthUsuarioFirebase(demoUser)
        setModoAuth("verificacaoEmail")
      }, 1000)
      return
    }

    try {
      const userCredential = await signInWithEmailAndPassword(auth!, emailLimpo, senhaLimpa)
      const firebaseUser = userCredential.user

      if (!firebaseUser.emailVerified) {
        setAuthUsuarioFirebase(firebaseUser)
        setModoAuth("verificacaoEmail")
        await sendEmailVerification(firebaseUser).catch(console.error)
        setErroAuth("Seu e-mail não está verificado. Enviamos um novo link de confirmação!")
        return
      }

      setAuthUsuarioFirebase(firebaseUser)
      await verificarUsernameEProsseguir(firebaseUser, "email")
    } catch (error: any) {
      console.error("Erro no Login com E-mail:", error)
      setErroAuth(traduzirErroFirebase(error.code))
    } finally {
      setLoadingAuth(false)
    }
  }

  const cadastrarComEmail = async () => {
    const emailLimpo = email.trim()
    const senhaLimpa = senha.trim()
    const confirmaSenhaLimpa = confirmaSenha.trim()

    if (!emailLimpo || !senhaLimpa || !confirmaSenhaLimpa) {
      setErroAuth("Preencha todos os campos do cadastro.")
      return
    }

    if (senhaLimpa !== confirmaSenhaLimpa) {
      setErroAuth("As senhas não coincidem.")
      return
    }

    if (senhaLimpa.length < 6) {
      setErroAuth("A senha deve conter no mínimo 6 caracteres.")
      return
    }

    setLoadingAuth(true)
    setErroAuth("")

    if (!isConfigured) {
      // Modo Demonstração
      setTimeout(() => {
        setLoadingAuth(false)
        const demoUser = { uid: "demo-email-123", email: emailLimpo, emailVerified: false }
        setAuthUsuarioFirebase(demoUser)
        setModoAuth("verificacaoEmail")
      }, 1000)
      return
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth!, emailLimpo, senhaLimpa)
      const firebaseUser = userCredential.user

      // Envia e-mail de confirmação
      await sendEmailVerification(firebaseUser)

      setAuthUsuarioFirebase(firebaseUser)
      setModoAuth("verificacaoEmail")
      setErroAuth("")
    } catch (error: any) {
      console.error("Erro no Cadastro com E-mail:", error)
      setErroAuth(traduzirErroFirebase(error.code))
    } finally {
      setLoadingAuth(false)
    }
  }

  const checarConfirmacaoEmail = async () => {
    setLoadingAuth(true)
    setErroAuth("")

    if (!isConfigured) {
      // Modo Demonstração
      setTimeout(async () => {
        setLoadingAuth(false)
        const demoUser = { ...authUsuarioFirebase, emailVerified: true }
        setAuthUsuarioFirebase(demoUser)
        await verificarUsernameEProsseguir(demoUser, "email")
      }, 1000)
      return
    }

    try {
      if (auth!.currentUser) {
        await auth!.currentUser.reload()
        const firebaseUser = auth!.currentUser

        if (firebaseUser.emailVerified) {
          await verificarUsernameEProsseguir(firebaseUser, "email")
        } else {
          setErroAuth("Seu e-mail ainda não foi confirmado. Verifique seu inbox!")
        }
      } else {
        setErroAuth("Sessão não encontrada. Tente fazer o login novamente.")
        setModoAuth("login")
      }
    } catch (error: any) {
      console.error("Erro ao checar confirmação de e-mail:", error)
      setErroAuth(error.message || "Erro ao checar status de confirmação.")
    } finally {
      setLoadingAuth(false)
    }
  }

  const reenviarEmailConfirmacao = async () => {
    if (!isConfigured) {
      alert("Demonstração: E-mail de confirmação reenviado!")
      return
    }

    try {
      if (auth!.currentUser) {
        await sendEmailVerification(auth!.currentUser)
        alert("Novo link de verificação enviado para seu e-mail!")
      }
    } catch (error: any) {
      alert("Erro ao reenviar link: " + error.message)
    }
  }

  const verificarUsernameEProsseguir = async (firebaseUser: any, tipoLogin: "google" | "email") => {
    setTipoLoginAtual(tipoLogin)
    if (!isConfigured) {
      // Demonstração: Exibe modal de apelido direto
      setNicknameGoogle(firebaseUser.displayName || firebaseUser.email.split("@")[0] || "")
      setShowNicknameModal(true)
      return
    }

    setLoadingAuth(true)
    socket.emit("sincronizarUsuario", {
      id: firebaseUser.uid,
      email: firebaseUser.email || "",
      nomeOriginal: firebaseUser.displayName || ""
    }, (res: {
      success: boolean;
      user?: {
        id: string;
        nome: string;
        quantidadeLogins: number;
        quantidadePartidas: number;
        vitoriasImpostor: number;
        vitoriasComuns: number;
      };
      error?: string;
    }) => {
      setLoadingAuth(false)
      if (res && res.success && res.user && res.user.nome) {
        // Usuário já tem nickname configurado no Postgres
        setUser(
          res.user.nome,
          tipoLogin,
          res.user.id,
          res.user.vitoriasImpostor,
          res.user.vitoriasComuns,
          res.user.quantidadeLogins,
          res.user.quantidadePartidas
        )
      } else {
        // Sem username no Postgres: abre o modal de escolha de username
        setNicknameGoogle(firebaseUser.displayName || firebaseUser.email.split("@")[0] || "")
        setShowNicknameModal(true)
      }
    })
  }

  const confirmarNicknameGoogle = async () => {
    const nomeLimpo = nicknameGoogle.trim()
    if (!nomeLimpo) return

    if (authUsuarioFirebase) {
      setLoadingAuth(true)
      if (!isConfigured) {
        // Modo demonstração
        setLoadingAuth(false)
        setShowNicknameModal(false)
        setUser(nomeLimpo, tipoLoginAtual || "email", authUsuarioFirebase.uid, 0, 0, 1, 0)
        return
      }

      socket.emit("atualizarNickname", {
        id: authUsuarioFirebase.uid,
        nickname: nomeLimpo
      }, (res: {
        success: boolean;
        user?: {
          id: string;
          nome: string;
          quantidadeLogins: number;
          quantidadePartidas: number;
          vitoriasImpostor: number;
          vitoriasComuns: number;
        };
        error?: string;
      }) => {
        setLoadingAuth(false)
        if (res && res.success && res.user && res.user.nome) {
          setShowNicknameModal(false)
          setUser(
            res.user.nome,
            tipoLoginAtual || "email",
            authUsuarioFirebase.uid,
            res.user.vitoriasImpostor,
            res.user.vitoriasComuns,
            res.user.quantidadeLogins,
            res.user.quantidadePartidas
          )
        } else {
          setErroAuth(res.error || "Erro ao salvar nickname no servidor.")
        }
      })
    }
  }

  const voltarParaLoginESignOut = async () => {
    setLoadingAuth(true)
    if (isConfigured) {
      await signOut(auth!).catch(console.error)
    }
    setAuthUsuarioFirebase(null)
    setModoAuth("login")
    setErroAuth("")
    setLoadingAuth(false)
  }

  const enviarTesteConexao = () => {
    setConnectionStatus("Enviando teste para o backend...")
    testarConexao()
  }

  return (
    <View style={[styles.container, localStyles.containerOverride]}>
      <Pressable
        style={({ hovered, pressed }) => [
          localStyles.themeToggle,
          hovered && localStyles.themeToggleHover,
          pressed && localStyles.pressedBtn,
        ]}
        onPress={mudarTema}
      >
        <FontAwesome
          name={theme === "dark" ? "sun-o" : "moon-o"}
          size={18}
          color={theme === "dark" ? "#F3C969" : "#101A13"}
        />
        <Text style={localStyles.themeToggleText}>
          {theme === "dark" ? "Tema claro" : "Tema escuro"}
        </Text>
      </Pressable>

      {/* Banner explicativo de redirect */}
      {redirectUrl && (
        <View style={localStyles.redirectBanner}>
          <FontAwesome name="lock" size={14} color="#D4A373" style={{ marginRight: 8 }} />
          <Text style={localStyles.redirectBannerText}>
            Faça login para entrar na sala de jogo
          </Text>
        </View>
      )}

      {/* Tag informativa de Modo Demonstração */}
      {!isConfigured && (
        <View style={localStyles.demoBadge}>
          <FontAwesome name="flask" size={12} color="#FFF" style={{ marginRight: 6 }} />
          <Text style={localStyles.demoBadgeText}>Modo de Demonstração (Sem Firebase)</Text>
        </View>
      )}

      {/* Título */}
      <View style={localStyles.headerContainer}>
        <FontAwesome name="user-secret" size={64} color="#159947" style={{ marginBottom: 12 }} />
        <Text style={styles.title}>SpyON</Text>
        <Text style={localStyles.tagline}>Descubra o espião. Proteja seu segredo.</Text>
      </View>

      {erroAuth ? <Text style={localStyles.errorText}>{erroAuth}</Text> : null}

      {modoAuth === "login" && (
        <View style={localStyles.optionsContainer}>
          {/* Logar com Google */}
          <Pressable
            style={({ pressed, hovered }) => [
              localStyles.authBtn,
              localStyles.googleBtn,
              hovered && localStyles.googleBtnHover,
              pressed && localStyles.pressedBtn,
            ]}
            onPress={logarComGoogle}
            disabled={loadingGoogle}
          >
            {loadingGoogle ? (
              <ActivityIndicator color="#000" size="small" />
            ) : (
              <>
                <FontAwesome name="google" size={20} color="#000" style={{ marginRight: 10 }} />
                <Text style={localStyles.googleBtnText}>Logar com o Google</Text>
              </>
            )}
          </Pressable>

          <View style={localStyles.dividerContainer}>
            <View style={localStyles.dividerLine} />
            <Text style={localStyles.dividerText}>ou entre com e-mail</Text>
            <View style={localStyles.dividerLine} />
          </View>

          {/* Formulário de Login com E-mail */}
          <View style={localStyles.formContainer}>
            <TextInput
              style={[styles.input, localStyles.inputOverride]}
              placeholder="Digite seu e-mail"
              placeholderTextColor="#7D8B80"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <TextInput
              style={[styles.input, localStyles.inputOverride]}
              placeholder="Digite sua senha"
              placeholderTextColor="#7D8B80"
              secureTextEntry
              autoCapitalize="none"
              value={senha}
              onChangeText={setSenha}
            />

            <Pressable
              style={({ pressed }) => [
                styles.button,
                localStyles.primaryBtn,
                pressed && localStyles.pressedBtn,
                loadingAuth && localStyles.disabledButton,
              ]}
              onPress={logarComEmail}
              disabled={loadingAuth}
            >
              {loadingAuth ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.buttonText}>Entrar</Text>
              )}
            </Pressable>

            <Pressable
              style={localStyles.switchLink}
              onPress={() => {
                setErroAuth("")
                setModoAuth("cadastro")
              }}
            >
              <Text style={localStyles.switchLinkText}>
                Não tem uma conta? <Text style={{ color: "#159947", fontWeight: "800" }}>Criar conta</Text>
              </Text>
            </Pressable>
          </View>

          <Pressable
            style={({ pressed, hovered }) => [
              localStyles.authBtn,
              localStyles.testConnectionBtn,
              hovered && localStyles.testConnectionBtnHover,
              pressed && localStyles.pressedBtn,
            ]}
            onPress={enviarTesteConexao}
          >
            <FontAwesome
              name="plug"
              size={18}
              color={theme === "dark" ? "#F4F7F2" : "#101A13"}
              style={{ marginRight: 10 }}
            />
            <Text style={localStyles.testConnectionText}>Testar conexão socket</Text>
          </Pressable>

          <Text style={localStyles.connectionStatus}>{connectionStatus}</Text>
        </View>
      )}

      {modoAuth === "cadastro" && (
        <View style={localStyles.optionsContainer}>
          <Text style={localStyles.formTitle}>Criar uma nova conta</Text>

          <View style={localStyles.formContainer}>
            <TextInput
              style={[styles.input, localStyles.inputOverride]}
              placeholder="Seu melhor e-mail"
              placeholderTextColor="#7D8B80"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <TextInput
              style={[styles.input, localStyles.inputOverride]}
              placeholder="Senha (mínimo 6 dígitos)"
              placeholderTextColor="#7D8B80"
              secureTextEntry
              autoCapitalize="none"
              value={senha}
              onChangeText={setSenha}
            />

            <TextInput
              style={[styles.input, localStyles.inputOverride]}
              placeholder="Confirme sua senha"
              placeholderTextColor="#7D8B80"
              secureTextEntry
              autoCapitalize="none"
              value={confirmaSenha}
              onChangeText={setConfirmaSenha}
            />

            <Pressable
              style={({ pressed }) => [
                styles.button,
                localStyles.primaryBtn,
                pressed && localStyles.pressedBtn,
                loadingAuth && localStyles.disabledButton,
              ]}
              onPress={cadastrarComEmail}
              disabled={loadingAuth}
            >
              {loadingAuth ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.buttonText}>Cadastrar</Text>
              )}
            </Pressable>

            <Pressable
              style={localStyles.switchLink}
              onPress={() => {
                setErroAuth("")
                setModoAuth("login")
              }}
            >
              <Text style={localStyles.switchLinkText}>
                Já tem uma conta? <Text style={{ color: "#159947", fontWeight: "800" }}>Fazer login</Text>
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {modoAuth === "verificacaoEmail" && (
        <View style={localStyles.optionsContainer}>
          <View style={localStyles.verificationCard}>
            <FontAwesome name="envelope-o" size={48} color="#159947" style={{ marginBottom: 16, alignSelf: "center" }} />

            <Text style={localStyles.formTitle}>Verifique seu e-mail</Text>

            <Text style={localStyles.verificationDescription}>
              Enviamos um link de confirmação para o endereço:{"\n"}
              <Text style={localStyles.userEmailBold}>{email}</Text>
            </Text>

            <Text style={localStyles.verificationInstructions}>
              Acesse o e-mail na sua caixa de entrada e clique no link de verificação. Depois, clique no botão abaixo para continuar!
            </Text>

            <Pressable
              style={({ pressed }) => [
                styles.button,
                localStyles.primaryBtn,
                pressed && localStyles.pressedBtn,
                loadingAuth && localStyles.disabledButton,
              ]}
              onPress={checarConfirmacaoEmail}
              disabled={loadingAuth}
            >
              {loadingAuth ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.buttonText}>Já verifiquei meu e-mail</Text>
              )}
            </Pressable>

            <Pressable
              style={[localStyles.authBtn, localStyles.testConnectionBtn, { marginTop: 12 }]}
              onPress={reenviarEmailConfirmacao}
            >
              <FontAwesome name="refresh" size={16} color={theme === "dark" ? "#FFF" : "#000"} style={{ marginRight: 8 }} />
              <Text style={localStyles.testConnectionText}>Reenviar e-mail de link</Text>
            </Pressable>

            <Pressable
              style={localStyles.backToLoginBtn}
              onPress={voltarParaLoginESignOut}
              disabled={loadingAuth}
            >
              <Text style={localStyles.backToLoginText}>Voltar para o Login</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Modal de confirmação de Apelido pós Google / Email */}
      <Modal visible={showNicknameModal} transparent animationType="slide">
        <View style={localStyles.modalOverlay}>
          <View style={localStyles.nicknameModalContent}>
            <View style={localStyles.modalHeader}>
              <FontAwesome
                name="user-circle"
                size={22}
                color="#159947"
                style={{ marginRight: 8 }}
              />
              <Text style={localStyles.nicknameModalTitle}>Escolha seu Apelido</Text>
            </View>
            <Text style={localStyles.nicknameModalSubtitle}>
              Como você quer ser conhecido nas salas do SpyON?
            </Text>

            <TextInput
              style={[styles.input, localStyles.inputOverride, { width: "100%", marginVertical: 14 }]}
              value={nicknameGoogle}
              onChangeText={setNicknameGoogle}
              placeholder="Digite seu apelido"
              placeholderTextColor="#7D8B80"
              maxLength={15}
            />

            <View style={{ flexDirection: "row", gap: 12, width: "100%", marginTop: 16 }}>
              <Pressable
                style={[
                  styles.redButton,
                  { flex: 1, minHeight: 46, paddingVertical: 10, marginVertical: 0 }
                ]}
                onPress={() => {
                  setShowNicknameModal(false)
                  voltarParaLoginESignOut()
                }}
              >
                <Text style={[styles.buttonText, { color: "#FFF" }]}>Voltar</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.button,
                  { flex: 1, minHeight: 46, paddingVertical: 10, marginVertical: 0 },
                  !nicknameGoogle.trim() && localStyles.disabledButton,
                ]}
                disabled={!nicknameGoogle.trim()}
                onPress={confirmarNicknameGoogle}
              >
                <Text style={styles.buttonText}>Confirmar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const createLocalStyles = (theme: "light" | "dark") => {
  const isDark = theme === "dark"
  const surface = isDark ? "#0F1712" : "#FFFFFF"
  const border = isDark ? "#294032" : "#D4E2D7"
  const text = isDark ? "#F4F7F2" : "#101A13"
  const muted = isDark ? "#B7C4BA" : "#526257"

  return StyleSheet.create({
    containerOverride: {
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 24,
    },
    headerContainer: {
      alignItems: "center",
      marginBottom: 30,
    },
    themeToggle: {
      position: "absolute",
      top: 18,
      right: 18,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 42,
      paddingHorizontal: 14,
      borderRadius: 8,
      backgroundColor: surface,
      borderWidth: 1,
      borderColor: border,
      zIndex: 2,
    },
    themeToggleHover: {
      backgroundColor: isDark ? "#15221B" : "#F7F8FA",
      borderColor: isDark ? "#3B4D40" : "#CBD5D0",
    },
    themeToggleText: {
      color: text,
      fontSize: 13,
      fontWeight: "800",
    },
    tagline: {
      color: muted,
      fontSize: 14,
      fontWeight: "600",
      marginTop: 6,
      textAlign: "center",
    },
    redirectBanner: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: isDark ? "#241F16" : "#FFF7ED",
      borderWidth: 1,
      borderColor: "#D4A373",
      borderRadius: 8,
      paddingVertical: 10,
      paddingHorizontal: 14,
      marginBottom: 16,
      width: "100%",
      maxWidth: 340,
    },
    redirectBannerText: {
      color: isDark ? "#E6C594" : "#A16207",
      fontSize: 13,
      fontWeight: "700",
      flex: 1,
    },
    demoBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#6366F1",
      borderRadius: 20,
      paddingVertical: 6,
      paddingHorizontal: 12,
      marginBottom: 20,
    },
    demoBadgeText: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "800",
    },
    optionsContainer: {
      width: "100%",
      maxWidth: 340,
      gap: 14,
    },
    authBtn: {
      flexDirection: "row",
      height: 52,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      width: "100%",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    googleBtn: {
      backgroundColor: "#FFFFFF",
      borderWidth: 1,
      borderColor: "#D4E2D7",
    },
    googleBtnText: {
      color: "#000000",
      fontSize: 15,
      fontWeight: "700",
    },
    googleBtnHover: {
      backgroundColor: "#F7F8FA",
      borderColor: "#A8ADB7",
    },
    pressedBtn: {
      transform: [{ scale: 0.98 }],
      opacity: 0.95,
    },
    dividerContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 10,
      width: "100%",
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: border,
    },
    dividerText: {
      color: muted,
      fontSize: 13,
      fontWeight: "600",
      paddingHorizontal: 10,
    },
    formContainer: {
      width: "100%",
      gap: 12,
    },
    formTitle: {
      color: text,
      fontSize: 18,
      fontWeight: "800",
      marginBottom: 10,
      textAlign: "center",
    },
    inputOverride: {
      width: "100%",
      height: 50,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: border,
      backgroundColor: isDark ? "#17211A" : "#F4FBF6",
      color: text,
      paddingHorizontal: 16,
      fontSize: 15,
    },
    primaryBtn: {
      height: 50,
      width: "100%",
      backgroundColor: "#159947",
      borderRadius: 8,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 6,
    },
    disabledButton: {
      backgroundColor: "#68736B",
      borderColor: "#68736B",
    },
    switchLink: {
      alignSelf: "center",
      marginTop: 6,
      paddingVertical: 4,
    },
    switchLinkText: {
      color: muted,
      fontSize: 14,
      fontWeight: "600",
    },
    testConnectionBtn: {
      backgroundColor: surface,
      borderWidth: 1,
      borderColor: border,
      marginTop: 10,
    },
    testConnectionBtnHover: {
      backgroundColor: isDark ? "#1F2B22" : "#F3F4F6",
      borderColor: isDark ? "#3E5A45" : "#B9C7BC",
    },
    testConnectionText: {
      color: text,
      fontSize: 15,
      fontWeight: "800",
    },
    connectionStatus: {
      color: muted,
      fontSize: 13,
      fontWeight: "700",
      textAlign: "center",
      lineHeight: 18,
    },
    errorText: {
      color: "#D43D3D",
      fontSize: 14,
      fontWeight: "700",
      textAlign: "center",
      marginBottom: 12,
      width: "100%",
      maxWidth: 340,
    },
    // Estilos de Verificação
    verificationCard: {
      width: "100%",
      backgroundColor: isDark ? "#121A15" : "#F0FAF4",
      borderRadius: 16,
      borderWidth: 1,
      borderColor: border,
      padding: 24,
      gap: 12,
    },
    verificationDescription: {
      fontSize: 14,
      color: text,
      textAlign: "center",
      lineHeight: 20,
      fontWeight: "600",
    },
    userEmailBold: {
      fontWeight: "800",
      color: "#159947",
    },
    verificationInstructions: {
      fontSize: 13,
      color: muted,
      textAlign: "center",
      lineHeight: 18,
      marginBottom: 8,
      fontWeight: "500",
    },
    backToLoginBtn: {
      alignSelf: "center",
      marginTop: 12,
      paddingVertical: 6,
    },
    backToLoginText: {
      color: "#D43D3D",
      fontSize: 14,
      fontWeight: "800",
    },
    // Estilos de Modal
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    nicknameModalContent: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: surface,
      borderColor: border,
      borderWidth: 1,
      borderRadius: 16,
      padding: 24,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 5,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 8,
    },
    nicknameModalTitle: {
      fontSize: 17,
      fontWeight: "800",
      color: text,
    },
    nicknameModalSubtitle: {
      fontSize: 14,
      color: muted,
      marginBottom: 20,
      fontWeight: "600",
    },
    modalCancelBtn: {
      paddingVertical: 8,
      alignSelf: "center",
      justifyContent: "center",
    },
    modalCancelText: {
      color: muted,
      fontSize: 14,
      fontWeight: "700",
    },
  })
}
