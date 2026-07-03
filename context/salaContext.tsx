import { createContext, useContext, useEffect, useState } from "react"
import { socket } from "@spyon/services/socket"
import { router } from "expo-router"
import { RoomDataDTO } from "@spyon/dto/roomDTO"
import { usePlayer } from "@spyon/context/playerContext"

type SalaContextData = {
  sala: RoomDataDTO | null
  setSala: (sala: RoomDataDTO | null) => void
  solicitarSala: (codigo: string) => void
}

const SalaContext = createContext<SalaContextData>({} as SalaContextData)

export function SalaProvider({ children }: { children: React.ReactNode }) {
  const [sala, setSala] = useState<RoomDataDTO | null>(null)
  const { player } = usePlayer()

  function solicitarSala(codigo: string) {
    socket.emit("jogoEmAndamento", codigo)
  }

  // Auto-reconexão inteligente caso a internet oscile ou o servidor backend seja reiniciado
  useEffect(() => {
    const handleConnect = () => {
      if (sala && player) {
        console.log("[Socket] Reconectado! Solicitando reentrada na sala:", sala.codigo)
        socket.emit("entrarSala", {
          codigo: sala.codigo,
          player: player,
        })
      }
    }

    socket.on("connect", handleConnect)

    return () => {
      socket.off("connect", handleConnect)
    }
  }, [sala, player])

  useEffect(() => {
    const handleAtualizarSala = (novaSala: RoomDataDTO) => {
      setSala(novaSala)
    }

    const handleJogoIniciado = (sala: RoomDataDTO) => {
      setSala(sala)
      router.replace({ pathname: "/mostrarFuncao", params: { data: JSON.stringify(sala) }})
    }

    socket.on("atualizarSala", handleAtualizarSala)
    socket.on("jogoIniciado", handleJogoIniciado)

    return () => {
      socket.off("atualizarSala", handleAtualizarSala)
      socket.off("jogoIniciado", handleJogoIniciado)
    }
  }, [])

  return (
    <SalaContext.Provider value={{ sala, setSala, solicitarSala }}>
      {children}
    </SalaContext.Provider>
  )
}

export function useSala() {
  return useContext(SalaContext)
}
