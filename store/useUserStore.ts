import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

function gerarId(): string {
  // Gera um ID único simples compatível com React Native (sem crypto.randomUUID)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}


type UserState = {
  id: string | null
  nome: string | null
  vitoriasImpostor: number
  vitoriasComuns: number
  quantidadeLogins: number
  quantidadePartidas: number
  tipoLogin: 'google' | 'email' | null
  isHydrated: boolean
  setUser: (
    nome: string,
    tipoLogin: 'google' | 'email',
    idPersonalizado?: string,
    vitoriasImpostor?: number,
    vitoriasComuns?: number,
    quantidadeLogins?: number,
    quantidadePartidas?: number
  ) => void
  incrementaVitoria: (funcao: 'impostor' | 'comum') => void
  logout: () => void
  setHydrated: () => void
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      id: null,
      nome: null,
      vitoriasImpostor: 0,
      vitoriasComuns: 0,
      quantidadeLogins: 0,
      quantidadePartidas: 0,
      tipoLogin: null,
      isHydrated: false,

      setUser: (nome, tipoLogin, idPersonalizado, vitoriasImpostor, vitoriasComuns, quantidadeLogins, quantidadePartidas) =>
        set((state) => ({
          id: idPersonalizado ?? (state.id ?? gerarId()),
          nome,
          tipoLogin,
          vitoriasImpostor: vitoriasImpostor !== undefined ? vitoriasImpostor : state.vitoriasImpostor,
          vitoriasComuns: vitoriasComuns !== undefined ? vitoriasComuns : state.vitoriasComuns,
          quantidadeLogins: quantidadeLogins !== undefined ? quantidadeLogins : state.quantidadeLogins,
          quantidadePartidas: quantidadePartidas !== undefined ? quantidadePartidas : state.quantidadePartidas,
        })),

      incrementaVitoria: (funcao) =>
        set((state) => {
          if (funcao === 'impostor') {
            return { vitoriasImpostor: state.vitoriasImpostor + 1 }
          } else {
            return { vitoriasComuns: state.vitoriasComuns + 1 }
          }
        }),

      logout: () => {
        // Desloga do Firebase também
        try {
          const { auth } = require('@spyon/services/firebase')
          if (auth && auth.currentUser) {
            auth.signOut().catch(console.error)
          }
        } catch (e) {
          // Ignora se o Firebase não estiver inicializado ainda
        }
        set({
          id: null,
          nome: null,
          vitoriasImpostor: 0,
          vitoriasComuns: 0,
          quantidadeLogins: 0,
          quantidadePartidas: 0,
          tipoLogin: null
        })
      },

      setHydrated: () => set({ isHydrated: true }),
    }),
    {
      name: 'user-storage',
      storage: createJSONStorage(() => AsyncStorage),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated()
      },
    }
  )
)
