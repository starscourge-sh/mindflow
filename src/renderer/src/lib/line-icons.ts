import {
  AppWindow, Bike, BookOpen, Brain, Briefcase, Camera, Car, ChartLine, ChefHat, CirclePlay, Code, Coffee, Dog, Dumbbell, Flag, Footprints, GraduationCap, Guitar, Hammer,
  Heart, House, KeyRound, Languages, Leaf, Mic, Mountain, Music, Palette, PenLine, PiggyBank, Plane, Rocket, Snowflake, Star, Sun, Target, Telescope, Trophy, Waves, type LucideIcon
} from 'lucide-react'

/** The line icons a goal, a folder, a group or a project can wear, kept by their names (goals.icon, note_groups.icon). */
export const LINES: Record<string, LucideIcon> = {
  flag: Flag, target: Target, trophy: Trophy, star: Star, heart: Heart, sun: Sun, briefcase: Briefcase, code: Code, 'app-window': AppWindow, rocket: Rocket, 'chart-line': ChartLine, 'piggy-bank': PiggyBank,
  car: Car, house: House, 'key-round': KeyRound, plane: Plane, mountain: Mountain, telescope: Telescope, snowflake: Snowflake, leaf: Leaf, dumbbell: Dumbbell, footprints: Footprints, bike: Bike, waves: Waves,
  'book-open': BookOpen, 'pen-line': PenLine, languages: Languages, 'graduation-cap': GraduationCap, music: Music, guitar: Guitar, palette: Palette, camera: Camera, 'circle-play': CirclePlay, mic: Mic,
  coffee: Coffee, 'chef-hat': ChefHat, dog: Dog, brain: Brain, hammer: Hammer
}
/** The same, as an icon menu offers them. */
export const LINE_CHOICES = Object.entries(LINES).map(([icon, Icon]) => ({ icon, name: icon.replace('-', ' '), Icon }))
/** A picture of your own kept as an icon. */
export const isPicture = (icon: string | null | undefined): icon is string => !!icon && icon.includes('://')
