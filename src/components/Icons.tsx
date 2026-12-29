/**
 * Single coherent icon system — Lucide outline icons, uniform 1.8px stroke.
 * Re-exported under stable local names so screens stay decoupled from the library.
 */
import type { ComponentType } from 'react'
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Folder,
  Home,
  Info,
  KeyRound,
  ListTodo,
  Lock,
  LogOut,
  Moon,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  ScanFace,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  TriangleAlert,
  Upload,
  X,
  type LucideProps,
} from 'lucide-react'

export interface IconProps extends LucideProps {
  size?: number
}

function outline(Icon: ComponentType<LucideProps>) {
  return function OutlineIcon({ strokeWidth = 1.8, ...rest }: IconProps) {
    return <Icon strokeWidth={strokeWidth} {...rest} />
  }
}

export const BrandEyeIcon = outline(Eye)
export const HomeIcon = outline(Home)
export const ShieldIcon = outline(ShieldCheck)
export const NoteIcon = outline(FileText)
export const TasksIcon = outline(ListTodo)
export const SettingsIcon = outline(Settings)
export const PlusIcon = outline(Plus)
export const SearchIcon = outline(Search)
export const CopyIcon = outline(Copy)
export const EyeIcon = outline(Eye)
export const EyeOffIcon = outline(EyeOff)
export const TrashIcon = outline(Trash2)
export const EditIcon = outline(Pencil)
export const PinIcon = outline(Pin)
export function PinFilledIcon({ size = 20, strokeWidth = 1.8, ...rest }: IconProps) {
  return <Pin size={size} strokeWidth={strokeWidth} fill="currentColor" {...rest} />
}
export const CloseIcon = outline(X)
export const ChevronRightIcon = outline(ChevronRight)
export const ChevronDownIcon = outline(ChevronDown)
export const ArrowLeftIcon = outline(ArrowLeft)
export const RefreshIcon = outline(RefreshCw)
export const FaceIdIcon = outline(ScanFace)
export const KeyIcon = outline(KeyRound)
export const LockIcon = outline(Lock)
export const MoonIcon = outline(Moon)
export const SunIcon = outline(Sun)
export const DownloadIcon = outline(Download)
export const UploadIcon = outline(Upload)
export const WarningIcon = outline(TriangleAlert)
export const CheckIcon = outline(Check)
export const InfoIcon = outline(Info)
export const ExternalLinkIcon = outline(ExternalLink)
export const SparkleIcon = outline(Sparkles)
export const ClockIcon = outline(Clock)
export const CalendarIcon = outline(Calendar)
export const FolderIcon = outline(Folder)
export const DotsIcon = outline(MoreHorizontal)
export const LogoutIcon = outline(LogOut)
export const DatabaseIcon = outline(Database)
export const FilterIcon = outline(SlidersHorizontal)
