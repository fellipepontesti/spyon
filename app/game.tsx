import {
  pedirDiscussao,
  aceitarDiscussao,
  recusarDiscussao,
  desconectar,
  socket
} from "@spyon/services/socket"
import { View, Text, TouchableOpacity, Modal, StyleSheet, ScrollView } from "react-native"
import { useEffect, useState } from "react"
import { Href, router, useLocalSearchParams } from "expo-router"
import { darkTheme, lightTheme } from "@spyon/styles/theme"
import { useTheme } from "@spyon/context/themeContext"
import { useSala } from "@spyon/context/salaContext"
import { useVoiceChat } from "@spyon/context/VoiceContext"
import { FontAwesome } from "@expo/vector-icons"
import { useUserStore } from "@spyon/store/useUserStore"

export default function Game() {
  const { theme } = useTheme()
  const styles = theme === "dark" ? darkTheme : lightTheme
  const localStyles = createLocalStyles(theme)
  const { sala, solicitarSala } = useSala()
  const meuId = useUserStore((state) => state.id)

  const params = useLocalSearchParams()
  const codigo: string = params.codigo ? params.codigo as string : ''
  const votacao: boolean = params.votacao === 'true'

  const [message, setMessage] = useState('')
  const [mostrarMensagem, setMostrarMensagem] = useState(true)
  const [modalDiscussao, setModalDiscussao] = useState(false)
  const [tempoDiscussao, setTempoDiscussao] = useState(15)
  const [respondeuDiscussao, setRespondeuDiscussao] = useState(false)

  const {
    isSupported,
    muted,
    toggleMute,
    joinedVoice,
    leaveVoiceChat
  } = useVoiceChat()

  useEffect(() => {
    if (codigo) {
      solicitarSala(codigo)
    }
  }, [codigo])

  useEffect(() => {
    const timer = setTimeout(() => {
      setMostrarMensagem(false)
    }, 5000)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (params.message) {
      setMessage(params.message as string)
      const timer = setTimeout(() => {
        setMessage('')
      }, 8000)
      return () => clearTimeout(timer)
    }
  }, [params.message])

  useEffect(() => {
    if (modalDiscussao) {
      const intervalo = setInterval(() => {
        setTempoDiscussao(prev => {
          if (prev <= 1) {
            clearInterval(intervalo)
            setModalDiscussao(false)
            return 0
          }
          return prev - 1
        })
      }, 1000)

      return () => clearInterval(intervalo)
    }
  }, [modalDiscussao])

  useEffect(() => {
    const handleNovaDiscussao = () => {
      setModalDiscussao(true)
      setTempoDiscussao(15)
      setRespondeuDiscussao(false)

      setTimeout(() => {
        if (!respondeuDiscussao && sala) {
          recusarDiscussao(sala.codigo)
        }
        setModalDiscussao(false)
      }, 15000)
    }

    const handleDiscussaoAprovada = () => {
      if (sala) {
        router.replace("/votacao")
      }
    }

    socket.on("novaSolicitacaoDiscussao", handleNovaDiscussao)
    socket.on("mudarParaVotacao", handleDiscussaoAprovada)

    return () => {
      socket.off("novaSolicitacaoDiscussao", handleNovaDiscussao)
      socket.off("mudarParaVotacao", handleDiscussaoAprovada)
    }
  }, [respondeuDiscussao, sala])

  if (!sala) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Carregando sala...</Text>
      </View>
    )
  }

  const handlePlayerClick = (jogadorId: string) => {
    if (!sala.turno) return

    const turno = sala.turno
    const eMeuTurno = turno.perguntaPlayerId === meuId

    if (turno.fase === "selecionar-respondente" && eMeuTurno) {
      if (jogadorId === meuId) return
      const jaRespondeu = sala.jogadoresResponderam?.includes(jogadorId)
      if (jaRespondeu) return

      socket.emit("selecionarRespondente", { codigo: sala.codigo, respostaPlayerId: jogadorId })
    } else if (turno.fase === "selecionar-perguntador" && eMeuTurno) {
      const jaPerguntou = sala.jogadoresPerguntaram?.includes(jogadorId)
      if (jaPerguntou) return

      socket.emit("selecionarProximoPerguntador", { codigo: sala.codigo, proximoPerguntadorId: jogadorId })
    }
  }

  const handleFinalizarTurno = () => {
    socket.emit("finalizarTurno", { codigo: sala.codigo })
  }

  const renderTurnoInfo = () => {
    if (!sala.turno) return null

    const turno = sala.turno
    const perguntador = sala.players.find(p => p.id === turno.perguntaPlayerId)
    const respondente = sala.players.find(p => p.id === turno.respostaPlayerId)

    const souPerguntador = turno.perguntaPlayerId === meuId
    const souRespondente = turno.respostaPlayerId === meuId

    return (
      <View style={localStyles.turnoContainer}>
        {turno.fase === "selecionar-respondente" && (
          <View style={localStyles.faseBox}>
            <Text style={localStyles.faseEmoji}>🤔</Text>
            {souPerguntador ? (
              <Text style={localStyles.faseInstructions}>
                <Text style={{ fontWeight: '800', color: '#159947' }}>Você é o perguntador!</Text> Clique no avatar de alguém que ainda não respondeu para iniciar o turno.
              </Text>
            ) : (
              <Text style={localStyles.faseInstructions}>
                Aguardando <Text style={{ fontWeight: '700' }}>{perguntador?.nome || 'Jogador'}</Text> selecionar quem responderá.
              </Text>
            )}
          </View>
        )}

        {turno.fase === "selecionar-perguntador" && (
          <View style={localStyles.faseBox}>
            <Text style={localStyles.faseEmoji}>👉</Text>
            {souPerguntador ? (
              <Text style={localStyles.faseInstructions}>
                <Text style={{ fontWeight: '800', color: '#159947' }}>Turno finalizado!</Text> Clique no avatar de outro participante (que ainda não perguntou) para ser o próximo perguntador.
              </Text>
            ) : (
              <Text style={localStyles.faseInstructions}>
                Aguardando <Text style={{ fontWeight: '700' }}>{perguntador?.nome || 'Jogador'}</Text> selecionar quem fará a próxima pergunta.
              </Text>
            )}
          </View>
        )}

        {turno.fase === "em-andamento" && (
          <View style={localStyles.emAndamentoBox}>
            <View style={[localStyles.cronometro, turno.tempoRestante <= 10 && localStyles.cronometroUrgente]}>
              <FontAwesome name="hourglass-half" size={14} color="#FFF" />
              <Text style={localStyles.cronometroText}>{turno.tempoRestante}s</Text>
            </View>

            <View style={localStyles.vsRow}>
              <View style={localStyles.vsCard}>
                <Text style={localStyles.vsRole}>❓ PERGUNTA</Text>
                <Text style={[localStyles.vsName, souPerguntador && localStyles.highlightName]}>
                  {perguntador?.nome}
                </Text>
              </View>
              <Text style={localStyles.vsText}>PARA</Text>
              <View style={localStyles.vsCard}>
                <Text style={localStyles.vsRole}>💬 RESPONDE</Text>
                <Text style={[localStyles.vsName, souRespondente && localStyles.highlightName]}>
                  {respondente?.nome || 'Aguardando...'}
                </Text>
              </View>
            </View>

            {(souPerguntador || souRespondente) && (
              <TouchableOpacity style={localStyles.finalizarButton} onPress={handleFinalizarTurno}>
                <FontAwesome name="check-circle" size={16} color="#FFF" />
                <Text style={localStyles.finalizarButtonText}>Finalizar Turno</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    )
  }

  const renderJogadoresList = () => {
    if (!sala.turno) return null

    const turno = sala.turno

    return (
      <View style={localStyles.jogadoresContainer}>
        <Text style={localStyles.listaTitle}>👥 Jogadores na Partida</Text>
        <View style={localStyles.listaGrid}>
          {sala.players.map((p) => {
            const ePerguntadorAtual = turno.perguntaPlayerId === p.id!
            const eRespondenteAtual = turno.respostaPlayerId === p.id!
            
            const jaPerguntou = sala.jogadoresPerguntaram?.includes(p.id!)
            const jaRespondeu = sala.jogadoresResponderam?.includes(p.id!)

            let clicavel = false
            let borderDestaque = false

            if (turno.fase === "selecionar-respondente" && turno.perguntaPlayerId === meuId) {
              clicavel = p.id! !== meuId && !jaRespondeu
            } else if (turno.fase === "selecionar-perguntador" && turno.perguntaPlayerId === meuId) {
              clicavel = p.id! !== meuId && !jaPerguntou
            }

            if (ePerguntadorAtual || eRespondenteAtual) {
              borderDestaque = true
            }

            return (
              <TouchableOpacity
                key={p.id!}
                style={[
                  localStyles.jogadorCard,
                  borderDestaque && localStyles.jogadorCardDestaque,
                  ePerguntadorAtual && localStyles.jogadorCardPerguntador,
                  eRespondenteAtual && localStyles.jogadorCardRespondente,
                  clicavel && localStyles.jogadorCardClicavel,
                ]}
                disabled={!clicavel}
                onPress={() => handlePlayerClick(p.id!)}
              >
                <View style={localStyles.cardHeader}>
                  <Text style={[localStyles.jogadorNome, p.id! === meuId && { color: '#D4A373', fontWeight: '800' }]}>
                    {p.nome} {p.id! === meuId && '(Você)'}
                  </Text>
                  
                  {ePerguntadorAtual && (
                    <View style={[localStyles.roleBadge, { backgroundColor: '#3498db' }]}>
                      <Text style={localStyles.roleBadgeText}>Perguntador</Text>
                    </View>
                  )}
                  {eRespondenteAtual && (
                    <View style={[localStyles.roleBadge, { backgroundColor: '#2ecc71' }]}>
                      <Text style={localStyles.roleBadgeText}>Respondente</Text>
                    </View>
                  )}
                </View>

                <View style={localStyles.statusRow}>
                  <View style={localStyles.statusBadge}>
                    <Text style={localStyles.statusIcon}>{jaPerguntou ? "❓ ✅" : "❓ ❌"}</Text>
                    <Text style={localStyles.statusLabel}>Perguntou</Text>
                  </View>
                  <View style={localStyles.statusBadge}>
                    <Text style={localStyles.statusIcon}>{jaRespondeu ? "💬 ✅" : "💬 ❌"}</Text>
                    <Text style={localStyles.statusLabel}>Respondeu</Text>
                  </View>
                </View>
              </TouchableOpacity>
            )
          })}
        </View>
      </View>
    )
  }

  return (
    <ScrollView contentContainerStyle={[styles.container, { paddingVertical: 24 }]}>
      <Text style={styles.title}>JOGO ROLANDO!</Text>

      <Text style={[styles.title, { fontSize: 16, marginBottom: 12 }]}>
        Chances restantes: {sala.quantidadeDeVotacoes - sala.tentativas}
      </Text>

      {message && (
        <Text style={[styles.subtitle, { color: '#E67E22', fontWeight: '700' }]}>{message}</Text>
      )}

      {/* Exibição do estado do turno atual */}
      {renderTurnoInfo()}

      {/* Lista de Jogadores e Ações */}
      {renderJogadoresList()}

      {isSupported && joinedVoice && (
        <TouchableOpacity
          style={[styles.button, { backgroundColor: muted ? "#D43D3D" : "#159947", flexDirection: "row", gap: 8, justifyContent: "center", width: "100%", maxWidth: 420 }]}
          onPress={toggleMute}
        >
          <FontAwesome name={muted ? "microphone-slash" : "microphone"} size={18} color="#FFF" />
          <Text style={[styles.buttonText, { color: "#FFF" }]}>
            {muted ? "Desmutar Voz" : "Mutar Voz"}
          </Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={[styles.button, { width: "100%", maxWidth: 420 }]} onPress={() => pedirDiscussao(sala.codigo)}>
        <Text style={styles.buttonText}>Pedir votação</Text>
      </TouchableOpacity>

      <TouchableOpacity 
        style={[styles.redButton, { width: "100%", maxWidth: 420 }]}
        onPress={() => {
          if (joinedVoice) {
            leaveVoiceChat()
          }
          desconectar(sala.codigo)
          router.replace('/home' as Href)
        }}
      >
        <Text style={[styles.buttonText, { color: "#FFF"}]}>Sair do jogo</Text>
      </TouchableOpacity>

      <Modal transparent visible={modalDiscussao} animationType="fade">
        <View style={styles.modalContainer}>
          <Text style={styles.modalTitle}>Discussão iniciada!</Text>
          <Text style={styles.modalSubtitle}>Tempo restante: {tempoDiscussao}s</Text>
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.acceptButton} onPress={() => {
              aceitarDiscussao(sala.codigo)
              setModalDiscussao(false)
              setRespondeuDiscussao(true)
            }}>
              <Text style={styles.gameButtonText}>Aceitar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.denyButton} onPress={() => {
              recusarDiscussao(sala.codigo)
              setModalDiscussao(false)
              setRespondeuDiscussao(true)
            }}>
              <Text style={styles.gameButtonText}>Negar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}

const createLocalStyles = (theme: "light" | "dark") => {
  const isDark = theme === "dark"
  const border = isDark ? "#294032" : "#D4E2D7"
  const text = isDark ? "#F4F7F2" : "#101A13"
  const muted = isDark ? "#B7C4BA" : "#526257"
  const cardBg = isDark ? "#121A15" : "#FFFFFF"

  return StyleSheet.create({
    turnoContainer: {
      width: "100%",
      maxWidth: 420,
      marginBottom: 16,
    },
    faseBox: {
      backgroundColor: isDark ? "#172A1F" : "#E8F5EE",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? "#1E422C" : "#C3E6D2",
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    faseEmoji: {
      fontSize: 24,
    },
    faseInstructions: {
      flex: 1,
      fontSize: 13,
      color: text,
      lineHeight: 18,
    },
    emAndamentoBox: {
      backgroundColor: cardBg,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: border,
      padding: 16,
      alignItems: "center",
    },
    cronometro: {
      backgroundColor: "#159947",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 4,
      paddingHorizontal: 12,
      borderRadius: 16,
      marginBottom: 14,
    },
    cronometroUrgente: {
      backgroundColor: "#C0392B",
    },
    cronometroText: {
      color: "#FFF",
      fontSize: 13,
      fontWeight: "800",
    },
    vsRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      width: "100%",
      marginVertical: 4,
    },
    vsCard: {
      flex: 1,
      alignItems: "center",
      padding: 8,
    },
    vsRole: {
      fontSize: 10,
      fontWeight: "800",
      color: muted,
      marginBottom: 4,
      letterSpacing: 0.5,
    },
    vsName: {
      fontSize: 16,
      fontWeight: "700",
      color: text,
      textAlign: "center",
    },
    highlightName: {
      color: "#D4A373",
      fontWeight: "800",
    },
    vsText: {
      fontSize: 11,
      fontWeight: "800",
      color: muted,
      marginHorizontal: 10,
    },
    finalizarButton: {
      backgroundColor: "#E67E22",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: 8,
      marginTop: 14,
      width: "100%",
      justifyContent: "center",
    },
    finalizarButtonText: {
      color: "#FFF",
      fontWeight: "800",
      fontSize: 14,
    },
    jogadoresContainer: {
      width: "100%",
      maxWidth: 420,
      marginBottom: 20,
    },
    listaTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: text,
      marginBottom: 10,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    listaGrid: {
      gap: 8,
    },
    jogadorCard: {
      backgroundColor: cardBg,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: border,
      padding: 12,
      opacity: 0.85,
    },
    jogadorCardClicavel: {
      borderColor: "#D4A373",
      borderWidth: 1.5,
      opacity: 1,
      backgroundColor: isDark ? "#211D19" : "#FFFBF6",
    },
    jogadorCardDestaque: {
      borderWidth: 1.5,
      opacity: 1,
    },
    jogadorCardPerguntador: {
      borderColor: "#3498db",
      backgroundColor: isDark ? "#172330" : "#EBF5FB",
    },
    jogadorCardRespondente: {
      borderColor: "#2ecc71",
      backgroundColor: isDark ? "#182C22" : "#EAFAF1",
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 8,
    },
    jogadorNome: {
      fontSize: 14,
      fontWeight: "700",
      color: text,
    },
    roleBadge: {
      paddingVertical: 2,
      paddingHorizontal: 6,
      borderRadius: 4,
    },
    roleBadgeText: {
      fontSize: 9,
      fontWeight: "800",
      color: "#FFF",
    },
    statusRow: {
      flexDirection: "row",
      gap: 16,
    },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    statusIcon: {
      fontSize: 12,
    },
    statusLabel: {
      fontSize: 11,
      color: muted,
      fontWeight: "600",
    },
  })
}
