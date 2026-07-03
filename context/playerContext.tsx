import { createContext, useContext, useState } from "react"
import { PlayerDTO } from "@spyon/dto/playerDTO"
import { socket } from "@spyon/services/socket"
import { useUserStore } from "@spyon/store/useUserStore"

export interface PlayerContextProps {
  player: PlayerDTO
  setNome: (nome: string) => void
  setVitorias: (funcao: 'impostor' | 'comum') => void
  setSocketId: (id: string | undefined) => void
}

const PlayerContext = createContext<PlayerContextProps | undefined>(undefined)

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const storeId = useUserStore((state) => state.id)
  const storeNome = useUserStore((state) => state.nome)
  const storeVitoriasImpostor = useUserStore((state) => state.vitoriasImpostor)
  const storeVitoriasComuns = useUserStore((state) => state.vitoriasComuns)
  const storeTipoLogin = useUserStore((state) => state.tipoLogin)
  const setUser = useUserStore((state) => state.setUser)
  const incrementaVitoria = useUserStore((state) => state.incrementaVitoria)
  const [socketId, setSocketIdState] = useState<string | undefined>(undefined)

  function salvarNome(nome: string) {
    setUser(nome, storeTipoLogin || "email")
  }

  function salvarVitorias(funcao: 'impostor' | 'comum') {
    incrementaVitoria(funcao)
  }

  const player: PlayerDTO = {
    id: storeId || "",
    nome: storeNome || "",
    vitorias: storeVitoriasImpostor + storeVitoriasComuns,
    socketId: socket.id || '',
    lugar: undefined,
    inicia: undefined,
    aceitarVotacao: undefined
  }

  return (
    <PlayerContext.Provider
      value={{
        player,
        setNome: salvarNome,
        setVitorias: salvarVitorias,
        setSocketId: setSocketIdState
      }}
    >
      {children}
    </PlayerContext.Provider>
  )
}

export function usePlayer() {
  const context = useContext(PlayerContext)
  if (!context) {
    throw new Error("usePlayer deve ser usado dentro de um PlayerProvider")
  }
  return context
}

