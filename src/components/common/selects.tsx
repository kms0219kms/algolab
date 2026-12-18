import { ALGORITHM_LIST, isAlgorithmId } from "@/algorithms/registry"
import type { AlgorithmId } from "@/algorithms/types"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DISTRIBUTIONS,
  DISTRIBUTION_LABELS,
  type Distribution,
} from "@/lib/random/datasets"

const ALGORITHM_ITEMS = ALGORITHM_LIST.map((a) => ({
  value: a.info.id,
  label: `${a.info.name} · ${a.info.koreanName}`,
}))
const DISTRIBUTION_ITEMS = DISTRIBUTIONS.map((d) => ({
  value: d,
  label: DISTRIBUTION_LABELS[d],
}))

function isDistribution(value: unknown): value is Distribution {
  return DISTRIBUTIONS.some((d) => d === value)
}

interface CommonProps {
  id?: string
  disabled?: boolean
  className?: string
  "aria-label"?: string
}

export function AlgorithmSelect({
  value,
  onChange,
  ...props
}: CommonProps & {
  value: AlgorithmId
  onChange: (value: AlgorithmId) => void
}) {
  return (
    <Select
      items={ALGORITHM_ITEMS}
      value={value}
      onValueChange={(v) => {
        if (typeof v === "string" && isAlgorithmId(v)) onChange(v)
      }}
      disabled={props.disabled}
    >
      <SelectTrigger
        id={props.id}
        className={props.className ?? "w-full"}
        aria-label={props["aria-label"]}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ALGORITHM_ITEMS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function DistributionSelect({
  value,
  onChange,
  ...props
}: CommonProps & {
  value: Distribution
  onChange: (value: Distribution) => void
}) {
  return (
    <Select
      items={DISTRIBUTION_ITEMS}
      value={value}
      onValueChange={(v) => {
        if (isDistribution(v)) onChange(v)
      }}
      disabled={props.disabled}
    >
      <SelectTrigger
        id={props.id}
        className={props.className ?? "w-full"}
        aria-label={props["aria-label"]}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {DISTRIBUTION_ITEMS.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
