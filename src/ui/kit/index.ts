/**
 * Баррел UI-кита (D-43): единственная публичная точка вендорной зоны —
 * домены импортируют '../kit'. Сами компоненты — канонические генерации
 * shadcn CLI с локальными правками по D-44 (см. README и пометки в файлах).
 */
export { Button, buttonVariants } from './button'
export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent } from './card'
export { DropdownMenu, DropdownMenuPortal, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from './dropdown-menu'
export { Kbd } from './kbd'
export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from './tooltip'
export { Collapsible, CollapsibleTrigger, CollapsibleContent } from './collapsible'
export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants } from './tabs'
