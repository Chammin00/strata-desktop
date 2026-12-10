package com.cham.gui.remote

/** US-layout HID usage tables for the keyboard and consumer-control collections. */
object HidKeys {
    const val MOD_CTRL = 0x01
    const val MOD_SHIFT = 0x02
    const val MOD_ALT = 0x04
    const val MOD_GUI = 0x08

    const val KEY_ENTER = 0x28
    const val KEY_BACKSPACE = 0x2A

    data class Stroke(val mods: Int, val usage: Int)

    private val modifierNames = mapOf(
        "ctrl" to MOD_CTRL, "control" to MOD_CTRL,
        "shift" to MOD_SHIFT,
        "alt" to MOD_ALT,
        "win" to MOD_GUI, "gui" to MOD_GUI, "meta" to MOD_GUI, "cmd" to MOD_GUI
    )

    private val namedKeys: Map<String, Int> = buildMap {
        put("enter", 0x28); put("ok", 0x28); put("return", 0x28)
        put("esc", 0x29); put("escape", 0x29)
        put("backspace", 0x2A)
        put("tab", 0x2B)
        put("space", 0x2C)
        put("capslock", 0x39)
        put("printscreen", 0x46); put("prtsc", 0x46)
        put("scrolllock", 0x47)
        put("pause", 0x48)
        put("insert", 0x49)
        put("home", 0x4A)
        put("pageup", 0x4B); put("pgup", 0x4B)
        put("delete", 0x4C); put("del", 0x4C)
        put("end", 0x4D)
        put("pagedown", 0x4E); put("pgdn", 0x4E)
        put("right", 0x4F)
        put("left", 0x50)
        put("down", 0x51)
        put("up", 0x52)
        put("apps", 0x65); put("contextmenu", 0x65)
        for (i in 1..12) put("f$i", 0x3A + (i - 1))
    }

    private val unshiftedSymbols = mapOf(
        '-' to 0x2D, '=' to 0x2E, '[' to 0x2F, ']' to 0x30, '\\' to 0x31,
        ';' to 0x33, '\'' to 0x34, '`' to 0x35, ',' to 0x36, '.' to 0x37, '/' to 0x38
    )

    private val shiftedSymbols = mapOf(
        '!' to 0x1E, '@' to 0x1F, '#' to 0x20, '$' to 0x21, '%' to 0x22,
        '^' to 0x23, '&' to 0x24, '*' to 0x25, '(' to 0x26, ')' to 0x27,
        '_' to 0x2D, '+' to 0x2E, '{' to 0x2F, '}' to 0x30, '|' to 0x31,
        ':' to 0x33, '"' to 0x34, '~' to 0x35, '<' to 0x36, '>' to 0x37, '?' to 0x38
    )

    private val lookalikes = mapOf(
        '\u2018' to '\'', '\u2019' to '\'', '\u201C' to '"', '\u201D' to '"',
        '\u2013' to '-', '\u2014' to '-', '\u00A0' to ' '
    )

    fun forChar(raw: Char): Stroke? {
        val c = lookalikes[raw] ?: raw
        return when (c) {
            in 'a'..'z' -> Stroke(0, 0x04 + (c - 'a'))
            in 'A'..'Z' -> Stroke(MOD_SHIFT, 0x04 + (c - 'A'))
            in '1'..'9' -> Stroke(0, 0x1E + (c - '1'))
            '0' -> Stroke(0, 0x27)
            '\n' -> Stroke(0, 0x28)
            '\t' -> Stroke(0, 0x2B)
            ' ' -> Stroke(0, 0x2C)
            else -> unshiftedSymbols[c]?.let { Stroke(0, it) }
                ?: shiftedSymbols[c]?.let { Stroke(MOD_SHIFT, it) }
        }
    }

    /** Parses "ctrl+shift+esc", "win+d", "alt+tab", "f5", "a", or just "win". */
    fun parseCombo(combo: String): Stroke? {
        var mods = 0
        var usage = 0
        for (token in combo.trim().lowercase().split('+').map { it.trim() }.filter { it.isNotEmpty() }) {
            val mod = modifierNames[token]
            if (mod != null) {
                mods = mods or mod
                continue
            }
            val named = namedKeys[token]
            if (named != null) {
                usage = named
                continue
            }
            if (token.length == 1) {
                val s = forChar(token[0]) ?: return null
                mods = mods or s.mods
                usage = s.usage
                continue
            }
            return null
        }
        if (mods == 0 && usage == 0) return null
        return Stroke(mods, usage)
    }

    /** HID Consumer Page (0x0C) usages. */
    val consumer = mapOf(
        "volup" to 0xE9,
        "voldown" to 0xEA,
        "mute" to 0xE2,
        "playpause" to 0xCD,
        "next" to 0xB5,
        "prev" to 0xB6,
        "stop" to 0xB7,
        "ffwd" to 0xB3,
        "rewind" to 0xB4,
        "chup" to 0x9C,
        "chdown" to 0x9D,
        "power" to 0x30,
        "menu" to 0x40,
        "search" to 0x221,
        "home" to 0x223,
        "back" to 0x224
    )
}
