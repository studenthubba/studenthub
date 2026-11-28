# Vodič za prelazak na React Native (Expo)

## 1. HTML tagovi -> React Native komponente
- `<div>` -> `<View>`
- `<p>`, `<h1>`, `<span>` -> `<Text>`
- `<img>` -> `<Image>` (obavezno dodati `width` i `height`)
- `<button>` -> `<Pressable>` ili `<TouchableOpacity>`
- `<input>` -> `<TextInput>`
- `<a>` (Link) -> Expo Router `<Link>` (i dalje radi)

## 2. CSS (globals.css) -> StyleSheet
- Klase (`.main-content`) prelaze u objekat: `const styles = StyleSheet.create({ mainContent: { ... } })`
- CSS Varijable (`--primary-orange`) -> zamijeniti direktnim hex kodovima (`#ff5722`) ili konstantama u temi.
- `backdrop-filter` (Glassmorphism) -> U React Native koristiti biblioteku `expo-blur` (`<BlurView>`).
- `:hover` efekti -> U React Native nema hovera, koristiti `Pressable` sa `({ pressed }) => ...` za vizuelni feedback.

## 3. Next.js Specifičnosti
- `"use client"` -> Briše se, cijela RN aplikacija je klijentska.
- `<Link href="...">` -> U Expo Routeru koristiti `<Link href="...">` (isti API).
- `useRouter` iz `next/navigation` -> `useRouter` iz `expo-router`.