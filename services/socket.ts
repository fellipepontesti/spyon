import { io } from "socket.io-client"
import Constants from "expo-constants"
import { CriarSalaDTO } from "@spyon/dto/criarSalaDTO"
import { EntrarSalaDTO } from "@spyon/dto/entrarSalaDTO"
import { PlayerDTO } from "@spyon/dto/playerDTO"

const getDevServerIp = () => {
  const hostUri = Constants.expoConfig?.hostUri
  if (!hostUri) return "192.168.0.14" // Fallback
  return hostUri.split(":")[0]
}

const SERVER_URL = `http://${getDevServerIp()}:3000`
export const socket = io(SERVER_URL, { transports: ["websocket"] })

export const criarSala = (data: CriarSalaDTO) => {
  socket.emit("criarSala", data)
}

export const entrarSala = (
  codigo: string,
  player: PlayerDTO,
  password?: string,
  owner?: boolean
) => {
  const data: EntrarSalaDTO = { player, codigo, password, owner }
  socket.emit("entrarSala", data)
}

export const voltarPraSala = (codigo: string, player: PlayerDTO) => {
  socket.emit("voltarPraSala", { codigo, player })
}

export const enviarMensagem = (salaId: string, mensagem: string) => {
  socket.emit("mensagem", { salaId, mensagem })
}

export const desconectar = (codigo: string) => {
  socket.emit("sairDaSala", codigo)
}

export const aceitarDiscussao = (codigo: string) => {
  socket.emit("votarNaDiscussao", { codigo, discussao: true })
}

export const recusarDiscussao = (codigo: string) => {
  socket.emit("votarNaDiscussao", { codigo, discussao: false })
}

export const iniciarJogo = (codigo: string) => {
  socket.emit("iniciarJogo", codigo)
}

export const pedirDiscussao = (codigo: string) => {
  socket.emit("pedirDiscussao", codigo)
}

export const testarConexao = () => {
  socket.emit("testeConexao", {
    origem: "tela-inicial",
    enviadoEm: new Date().toISOString()
  })
}
