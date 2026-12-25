import {
  Activity,
  LayoutDashboard,
  Layers,
  ListTree,
  ScrollText,
  Settings2,
  SlidersHorizontal,
  Waypoints,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  description: string
  icon: LucideIcon
  keywords: string
}

export interface BottomNavItem {
  path: string
  label: string
}

export const NAV_ITEMS: NavItem[] = [
  {
    path: '/',
    label: '网络概览',
    description: '实时流量、核心状态与运行指标',
    icon: LayoutDashboard,
    keywords: 'dashboard overview home 首页 仪表盘 概览',
  },
  {
    path: '/proxies',
    label: '代理节点',
    description: '策略组切换与节点延迟检测',
    icon: Waypoints,
    keywords: 'proxies nodes groups 节点 策略组 代理 测速',
  },
  {
    path: '/providers',
    label: '资源中心',
    description: '订阅提供者与规则集合',
    icon: Layers,
    keywords: 'providers subscription 订阅 机场 规则集 提供者',
  },
  {
    path: '/rules',
    label: '路由规则',
    description: '查看、筛选并临时启停规则',
    icon: ListTree,
    keywords: 'rules routing 规则 分流 路由',
  },
  {
    path: '/connections',
    label: '实时连接',
    description: '追踪活跃连接、链路与流量',
    icon: Activity,
    keywords: 'connections traffic 连接 实时 链路',
  },
  {
    path: '/logs',
    label: '运行日志',
    description: '实时内核日志流与级别筛选',
    icon: ScrollText,
    keywords: 'logs events 日志 运行 终端',
  },
  {
    path: '/config',
    label: '配置中心',
    description: '运行参数、重载与内核维护',
    icon: SlidersHorizontal,
    keywords: 'config settings ports tun 配置 端口',
  },
  {
    path: '/settings',
    label: '偏好设置',
    description: '外观主题、控制器连接与数据源',
    icon: Settings2,
    keywords: 'settings theme controller 设置 主题 控制器 连接',
  },
]

export const BOTTOM_NAV_ITEMS: BottomNavItem[] = [
  { path: '/', label: '首页' },
  { path: '/proxies', label: '代理节点' },
  { path: '/logs', label: '日志' },
  { path: '/settings', label: '设置' },
]

export const MORE_NAV_ITEMS: NavItem[] = NAV_ITEMS.filter(
  (item) => !BOTTOM_NAV_ITEMS.some((nav) => nav.path === item.path),
)

export function findNavItem(pathname: string): NavItem {
  return NAV_ITEMS.find((item) => item.path === pathname) ?? NAV_ITEMS[0]
}
