import { CookingPot, Fan, Gift, Paintbrush, Sparkles } from 'lucide-react'

export const categories = [
  { name: 'Logística y seguridad', icon: Fan, tone: 'green' },
  { name: 'Limpieza', icon: Sparkles, tone: 'gold' },
  { name: 'Tradiciones navideñas', icon: Gift, tone: 'red' },
  { name: 'Alimentos y bebidas', icon: CookingPot, tone: 'gold' },
  { name: 'Materiales', icon: Paintbrush, tone: 'green' },
]

export const items = [
  { id: 'botiquin', category: 0, name: 'Botiquín de primeros auxilios', units: ['botiquín', 'botiquines'] },
  { id: 'ventiladores', category: 0, name: 'Ventiladores', units: ['ventilador', 'ventiladores'] },
  { id: 'extensiones', category: 0, name: 'Extensiones', units: ['extensión', 'extensiones'] },
  { id: 'bolsas', category: 1, name: 'Bolsas de basura', units: ['bolsa de basura', 'bolsas de basura'] },
  { id: 'jergas', category: 1, name: 'Jergas', units: ['jerga', 'jergas'] },
  { id: 'escobas', category: 1, name: 'Escobas', units: ['escoba', 'escobas'] },
  { id: 'soga', category: 2, name: 'Soga para piñata', units: ['soga para piñata', 'sogas para piñata'] },
  { id: 'pinata', category: 2, name: 'Piñata navideña', units: ['piñata', 'piñatas'] },
  { id: 'velas', category: 2, name: 'Velitas para pedir posada', units: ['paquete de velitas', 'paquetes de velitas'], label: 'paquetes' },
  { id: 'ponche', category: 3, name: 'Ponche', units: ['aportación de ponche', 'aportaciones de ponche'] },
  { id: 'agua', category: 3, name: 'Garrafones de agua', units: ['garrafón de agua', 'garrafones de agua'] },
  { id: 'dulces', category: 3, name: 'Dulces', units: ['bolsa de dulces', 'bolsas de dulces'], label: 'bolsas' },
  { id: 'frutas', category: 3, name: 'Frutas para la piñata', units: ['fruta', 'frutas'], label: 'personas' },
  { id: 'botanas', category: 3, name: 'Botanas', units: ['botana', 'botanas'] },
  { id: 'postres', category: 3, name: 'Postres navideños', units: ['postre navideño', 'postres navideños'] },
  { id: 'plumones', category: 4, name: 'Plumones', units: ['caja de plumones', 'cajas de plumones'], label: 'caja' },
  { id: 'tijeras', category: 4, name: 'Tijeras', units: ['par de tijeras', 'pares de tijeras'] },
]

export type Item = (typeof items)[number]

export function describe(item: Item, amount: number) {
  return item.id === 'frutas' ? `${amount * 10} frutas para la piñata` : `${amount} ${item.units[amount === 1 ? 0 : 1]}`
}

export const previewCapacity = Object.fromEntries(items.map((item, index) => [
  item.id, [1, 4, 5, 5, 3, 3, 2, 2, 4, 2, 2, 6, 6, 3, 3, 1, 2][index],
]))
