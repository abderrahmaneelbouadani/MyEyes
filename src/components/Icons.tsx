/**
 * Single coherent icon system — Lucide outline icons, uniform 1.8px stroke.
 * Re-exported under stable local names so screens stay decoupled from the library.
 */
import { useId, type ComponentType } from 'react'
import {
  ArrowLeft,
  Bold,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Folder,
  Hand,
  HardDrive,
  Heading2,
  Home,
  ImagePlus,
  Info,
  Italic,
  KeyRound,
  LayoutGrid,
  Lightbulb,
  List,
  ListChecks,
  ListOrdered,
  ListPlus,
  LoaderCircle,
  Lock,
  LockOpen,
  LogOut,
  Moon,
  MoreHorizontal,
  NotebookText,
  Pencil,
  Pin,
  Plane,
  Plus,
  RefreshCw,
  RemoveFormatting,
  RotateCcw,
  ScanFace,
  Search,
  SearchX,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SquareCheck,
  SquarePen,
  Strikethrough,
  Sun,
  Timer,
  Trash2,
  TriangleAlert,
  Underline,
  Upload,
  UserRound,
  WandSparkles,
  Briefcase,
  X,
  type LucideProps,
} from 'lucide-react'

export interface IconProps extends LucideProps {
  size?: number
}

function outline(Icon: ComponentType<LucideProps>) {
  return function OutlineIcon({ strokeWidth = 2, size = 20, className, ...rest }: IconProps) {
    return (
      <Icon
        size={size}
        strokeWidth={strokeWidth}
        className={['i', className].filter(Boolean).join(' ')}
        {...rest}
      />
    )
  }
}

/** Exact MyEyes eye mark from the design package (gradient almond + iris + pupil). */
export function BrandEyeIcon({ size = 48, ...rest }: IconProps) {
  const uid = useId().replace(/:/g, '')
  const gradient = `me-g-${uid}`
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} role="img" aria-label="MyEyes" {...rest}>
      <defs>
        <linearGradient id={gradient} gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="76">
          <stop offset="0" stopColor="#B69AFF" />
          <stop offset="1" stopColor="#7954DF" />
        </linearGradient>
      </defs>
      <path
        d="M6 48C18 29 32 20 48 20s30 9 42 28C78 67 64 76 48 76S18 67 6 48Z"
        fill="none"
        stroke={`url(#${gradient})`}
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <path
        fill={`url(#${gradient})`}
        fillRule="evenodd"
        d="M48 31a17 17 0 1 1 0 34 17 17 0 0 1 0-34Zm0 11a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z"
      />
    </svg>
  )
}

export const HomeIcon = outline(Home)
export const ShieldIcon = outline(ShieldCheck)
export const ShieldCheckIcon = outline(ShieldCheck)
export const VaultIcon = outline(KeyRound)
export const NoteIcon = outline(NotebookText)
export const TasksIcon = outline(CircleCheck)
export const SettingsIcon = outline(Settings)
export const PlusIcon = outline(Plus)
export const SearchIcon = outline(Search)
export const CopyIcon = outline(Copy)
export const EyeIcon = outline(Eye)
export const EyeOffIcon = outline(EyeOff)
export const TrashIcon = outline(Trash2)
export const EditIcon = outline(Pencil)
export const PinIcon = outline(Pin)
export function PinFilledIcon({ size = 20, strokeWidth = 2, className, ...rest }: IconProps) {
  return (
    <Pin
      size={size}
      strokeWidth={strokeWidth}
      fill="currentColor"
      className={['i', className].filter(Boolean).join(' ')}
      {...rest}
    />
  )
}
export const CloseIcon = outline(X)
export const ChevronRightIcon = outline(ChevronRight)
export const ChevronLeftIcon = outline(ChevronLeft)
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
export const ListIcon = outline(List)
export const XIcon = outline(X)
export const DatabaseIcon = outline(Database)
export const FilterIcon = outline(SlidersHorizontal)
export const ShieldAlertIcon = outline(ShieldAlert)
export const LockOpenIcon = outline(LockOpen)
export const SearchXIcon = outline(SearchX)
export const SquarePenIcon = outline(SquarePen)
export const ListPlusIcon = outline(ListPlus)
export const WandSparklesIcon = outline(WandSparkles)
export const CircleAlertIcon = outline(CircleAlert)
export const CircleCheckIcon = outline(CircleCheck)
export const HandIcon = outline(Hand)
export const TimerIcon = outline(Timer)
export const HardDriveIcon = outline(HardDrive)
export const LayoutGridIcon = outline(LayoutGrid)
export const FlagIcon = outline(Flag)
export const RotateCcwIcon = outline(RotateCcw)
export const BriefcaseIcon = outline(Briefcase)
export const PlaneIcon = outline(Plane)
export const LightbulbIcon = outline(Lightbulb)
export const UserRoundIcon = outline(UserRound)
export const SquareCheckIcon = outline(SquareCheck)
export const LoaderIcon = outline(LoaderCircle)
export const BoldIcon = outline(Bold)
export const ItalicIcon = outline(Italic)
export const UnderlineIcon = outline(Underline)
export const StrikethroughIcon = outline(Strikethrough)
export const HeadingIcon = outline(Heading2)
export const ListOrderedIcon = outline(ListOrdered)
export const ChecklistIcon = outline(ListChecks)
export const ImagePlusIcon = outline(ImagePlus)
export const ClearFormatIcon = outline(RemoveFormatting)
