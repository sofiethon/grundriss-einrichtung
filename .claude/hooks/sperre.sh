#!/bin/bash
# Innolab-Vorlage: Sicherheitsnetz gegen Versehen – blockt wenige gefährliche Befehle, auch wenn settings.json sie erlaubt.
# Claude Code ruft das vor jedem Bash-Befehl auf (PreToolUse); Exit 2 = Befehl wird nicht ausgeführt, die Meldung geht an Claude.
# Der Befehl wird wie von der Shell zerlegt (Anführungszeichen, ; && || | und Zeilenumbrüche), Hüllen wie bash -c, env,
# timeout werden ausgepackt; zusätzlich prüft eine grobe Suche den ganzen Text. Im Zweifel: sperren.
exec /usr/bin/python3 -c '
import json, re, shlex, sys
def sperren(grund):
    print(f"Gesperrt in der Innolab-Vorlage: {grund}. Nicht umgehen – sag der Person, sie soll Markus fragen.", file=sys.stderr)
    sys.exit(2)
try:
    befehl = json.load(sys.stdin)["tool_input"]["command"]
    assert isinstance(befehl, str)
except Exception:
    sperren("Befehl nicht lesbar")
def lang(a, *optionen):  # git akzeptiert abgekürzte lange Optionen: --forc, --har
    a = a.split("=", 1)[0]
    return a.startswith("--") and len(a) > 2 and any(o.startswith(a) for o in optionen)
HUELLEN = {"env", "command", "builtin", "exec", "nice", "nohup", "time", "timeout", "xargs", "sudo", "caffeinate"}
SHELLS = {"bash", "sh", "zsh", "dash", "eval"}
def pruefe(text, tiefe=0):
    if tiefe > 3:
        sperren("Befehl zu verschachtelt")
    if "`" in text or "$(" in text:
        for innen in re.findall(r"`([^`]*)`|\$\(([^()]*)\)", text):
            pruefe(innen[0] or innen[1], tiefe + 1)
    text = text.replace("\r", "\n").replace("\n", " ; ")
    try:
        lex = shlex.shlex(text, posix=True, punctuation_chars=";&|()")
        lex.whitespace_split = True
        woerter = list(lex)
    except ValueError:
        sperren("Befehl nicht lesbar (Anführungszeichen?)")
    teile, akt = [], []
    for w in woerter:
        if w and set(w) <= set(";&|()"):
            teile.append(akt); akt = []
        else:
            akt.append(w)
    teile.append(akt)
    for t in teile:
        while t:
            kopf = t[0].rsplit("/", 1)[-1]
            if "=" in t[0] and not t[0].startswith("-"):
                t = t[1:]
            elif kopf in HUELLEN:
                t = t[1:]
                while t and (t[0].startswith("-") or re.fullmatch(r"[0-9.]+[smhd]?", t[0]) or "=" in t[0]):
                    t = t[1:]
            else:
                break
        if not t:
            continue
        prog, args = t[0].rsplit("/", 1)[-1], t[1:]
        if prog in SHELLS:
            if prog == "eval":
                pruefe(" ".join(args), tiefe + 1)
            elif "-c" in args and args.index("-c") + 1 < len(args):
                pruefe(args[args.index("-c") + 1], tiefe + 1)
            continue
        if prog == "git":
            nicht_opt = [a for a in args if not a.startswith("-")]
            # Unterbefehl: erstes Wort, das ein bekannter Befehl ist (Werte globaler Optionen überspringen)
            sub = next((a for a in nicht_opt if a in ("push", "branch", "reset", "clean", "checkout", "switch", "restore", "commit", "merge", "rebase", "pull", "fetch", "status", "log", "diff", "add", "stash", "revert", "remote", "tag", "worktree")), "")
            rest = args[args.index(sub) + 1:] if sub else args
            if sub == "push":
                for a in rest:
                    if lang(a, "--force", "--force-with-lease", "--force-if-includes", "--delete", "--mirror", "--prune"):
                        sperren("Push mit --force oder Löschen auf GitHub")
                    if a.startswith("-") and not a.startswith("--") and ("f" in a or "d" in a):
                        sperren("Push mit --force oder Löschen auf GitHub")
                    if a.startswith("+") or a.startswith(":") or ":+" in a:
                        sperren("Push mit --force oder Löschen auf GitHub")
            if sub == "branch" and any(a == "-D" or (a.startswith("-") and not a.startswith("--") and "f" in a) or lang(a, "--force") for a in rest):
                sperren("Branch erzwungen löschen")
            if sub == "reset" and any(lang(a, "--hard") for a in rest):
                sperren("git reset --hard")
            if sub == "clean":
                sperren("git clean")
            if sub == "rebase":
                sperren("git rebase")
        if prog == "gh":
            if args[:2] == ["pr", "merge"] and any(lang(a, "--admin") for a in args):
                sperren("Merge mit --admin")
            if args[:1] == ["repo"] and len(args) > 1 and args[1] in ("delete", "archive", "rename", "edit"):
                sperren("Repo löschen oder umbauen")
            if args[:1] == ["api"] and any(a.upper().replace(" ", "") in ("DELETE", "-XDELETE", "--METHOD=DELETE") for a in args):
                sperren("Löschen über die GitHub-API")
        if prog == "vercel" or (prog == "npx" and args[:1] == ["vercel"]):
            va = [a for a in (args[1:] if prog == "npx" else args) if not a.startswith("-")]
            if va[:1] and va[0] in ("remove", "rm", "domains", "dns", "teams", "certs", "alias") or va[:2] in (["env", "rm"], ["env", "remove"], ["project", "rm"], ["project", "remove"]):
                sperren("Vercel-Projekt, Domains oder Variablen löschen")
pruefe(befehl)
# grobe Suche über den ganzen Text als zweite Schicht
if re.search(r"push\b[^\n;&|]*(\s--force|\s-[a-zA-Z]*f[a-zA-Z]*\b|\s[\x27\x22]?\+\w|\s[\x27\x22]?:\w)", befehl) or re.search(r"reset\s+--hard|pr\s+merge[^\n]*--admin|repo\s+delete", befehl):
    sperren("Push mit --force, Löschen oder --admin")
sys.exit(0)
'
