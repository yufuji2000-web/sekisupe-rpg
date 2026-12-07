"""用語の音声ファイル(MP3)を作る。画面を消しても聞けるように、アプリの「耳で聞く」から再生する。
使い方: pip install pyopenjtalk numpy して  python tools/make_audio.py
入力 data/terms.json, data/memo_lists.json → 出力 audio/*.mp3 と audio/index.json
  terms-<分野>.mp3 : 用語→間→解説（聞いて理解する）
  memo-<分野>.mp3  : 用語→ひとこと(s) を3回。2回目からは答えの前に間（丸暗記）
  list-<n>.mp3     : ポート番号などの一問一答（丸暗記）
読み上げは Open JTalk(無料・オフライン)。英単語の読みは READ で直す。"""
import json, os, re, subprocess, sys, tempfile, wave
import numpy as np
import pyopenjtalk

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GROUPS = ['攻撃', 'Web', '暗号・認証', 'ネットワーク', '管理', 'システム', '開発・DB', 'マネジメント', 'ストラテジ', '法規']
SLUG = {'攻撃': 'attack', 'Web': 'web', '暗号・認証': 'crypto', 'ネットワーク': 'network', '管理': 'management', 'システム': 'system',
        '開発・DB': 'dev', 'マネジメント': 'pm', 'ストラテジ': 'strategy', '法規': 'law'}
SPEED = 1.1
PAUSE_TERM = 1.8   # 用語名のあと(思い出す時間)
PAUSE_NEXT = 1.5   # 解説のあと
READ = {
 'Adversarial Examples': 'アドバーサリアル・イグザンプルズ', 'Certificate Transparency': 'サーティフィケート・トランスペアレンシー',
 'Cross-Origin Resource Sharing': 'クロスオリジン・リソース・シェアリング', 'Data Loss Prevention': 'データ・ロス・プリベンション',
 'Security Operation Center': 'セキュリティ・オペレーション・センター', 'Mobile Device Management': 'モバイル・デバイス・マネジメント',
 'HTTP Strict Transport Security': 'エイチティーティーピー・ストリクト・トランスポート・セキュリティ', 'Remote Access Tool': 'リモート・アクセス・ツール',
 'Infrastructure as Code': 'インフラストラクチャー・アズ・コード', 'Enhanced Open': 'エンハンスト・オープン', 'Exploit Kit': 'エクスプロイト・キット',
 'Model Inversion': 'モデル・インバージョン', 'X-Frame-Options': 'エックス・フレーム・オプションズ', 'JPCERT/CC': 'ジェイピーサート・シーシー',
 'SECURITY ACTION': 'セキュリティ・アクション', 'ATT&CK': 'アタック', 'C&C': 'シーアンドシー', 'S/MIME': 'エスマイム', 'SHA-256': 'シャー・ニゴーロク',
 'EAP-TLS': 'イープ・ティーエルエス', 'CSMA/CD': 'シーエスエムエー・シーディー', 'CSMA/CA': 'シーエスエムエー・シーエー', 'ISO/IEC': 'アイエスオー・アイイーシー',
 'TCP/UDP': 'ティーシーピー・ユーディーピー', 'HttpOnly': 'エイチティーティーピー・オンリー', 'WebAuthn': 'ウェブオースン', 'DevSecOps': 'デブセックオプス',
 'DevOps': 'デブオプス', 'JavaScript': 'ジャバスクリプト', 'PowerShell': 'パワーシェル', 'Memcached': 'メムキャッシュディー', 'MyJVN': 'マイ・ジェイブイエヌ',
 'OpenID Connect': 'オープンアイディー・コネクト', 'OpenID': 'オープンアイディー', 'SameSite': 'セイムサイト', 'OAuth': 'オーオース', 'Kerberos': 'ケルベロス',
 'DNSSEC': 'ディーエヌエスセック', 'IPsec': 'アイピーセック', 'IaaS': 'イアース', 'PaaS': 'パース', 'SaaS': 'サース', 'QinQ': 'キューインキュー',
 'CRYPTREC': 'クリプトレック', 'ISMAP': 'イスマップ', 'JISEC': 'ジセック', 'CASB': 'キャスビー', 'SASE': 'サシー', 'SAML': 'サムル', 'RADIUS': 'ラディウス',
 'MITRE': 'マイター', 'NIST': 'ニスト', 'FIDO2': 'ファイドツー', 'FIDO': 'ファイド', 'RAID': 'レイド', 'NAPT': 'ナプト', 'NAT': 'ナット', 'SWOT': 'スウォット',
 'ACID': 'アシッド', 'CHAP': 'チャップ', 'PAP': 'パップ', 'CIDR': 'サイダー', 'CSIRT': 'シーサート', 'DMARC': 'ディーマーク', 'DKIM': 'ディーキム',
 'POP3S': 'ポップスリー・エス', 'POP3': 'ポップスリー', 'IMAPS': 'アイマップ・エス', 'IMAP': 'アイマップ', 'VXLAN': 'ブイエックスラン', 'VLAN': 'ブイラン',
 'LAN': 'ラン', 'DDoS': 'ディードス', 'SBOM': 'エスボム', 'SIEM': 'シーム', 'SOC': 'ソック', 'OP25B': 'オーピーニーゴービー', 'OODA': 'ウーダ',
 'ACK': 'アック', 'SYN': 'シン', 'Cookie': 'クッキー', 'secure': 'セキュア', 'syslog': 'シスログ', 'ping': 'ピング', 'Web': 'ウェブ', 'IPv4': 'アイピーブイフォー',
 'IPv6': 'アイピーブイシックス', 'WPA2': 'ダブリューピーエーツー', 'WPA3': 'ダブリューピーエースリー', 'L2TP': 'エルツーティーピー', 'IEEE': 'アイトリプルイー',
 'GDPR': 'ジーディーピーアール', 'Telnet': 'テルネット', 'MD5': 'エムディーファイブ', 'SHA-1': 'シャーワン', 'LDAP': 'エルダップ', 'SMTPS': 'エスエムティーピーエス', 'PCI DSS': 'ピーシーアイ・ディーエスエス', 'AI': 'エーアイ', 'EU': 'イーユー',
}
LETTER = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', ['エー', 'ビー', 'シー', 'ディー', 'イー', 'エフ', 'ジー', 'エイチ', 'アイ', 'ジェー', 'ケー', 'エル', 'エム', 'エヌ', 'オー', 'ピー', 'キュー', 'アール', 'エス', 'ティー', 'ユー', 'ブイ', 'ダブリュー', 'エックス', 'ワイ', 'ゼット']))
_keys = sorted(READ, key=len, reverse=True)
_pat = re.compile('|'.join(re.escape(k) for k in _keys))

def reading(s):
    s = re.sub(r'(?<=ISO/IEC )\d{4,5}|(?<=ISO )\d{4,5}|(?<=JIS Q )\d{5}|(?<=27001と)\d{5}', lambda m: ''.join(['ゼロ', 'イチ', 'ニー', 'サン', 'ヨン', 'ゴー', 'ロク', 'ナナ', 'ハチ', 'キュー'][int(c)] for c in m.group(0)), s)
    s = s.replace('802.1X', 'ハチマルニー・テン・イチ・エックス').replace('802.1Q', 'ハチマルニー・テン・イチ・キュー')
    s = _pat.sub(lambda m: READ[m.group(0)], s)
    # 辞書にない英大文字は1文字ずつ読む（SSH→エスエスエイチ）
    s = re.sub(r'[A-Z]', lambda m: LETTER[m.group(0)] , s)
    s = s.replace('（', '、').replace('）', '、').replace('＋', 'プラス')
    return s

def tts(text):
    parts = [p for p in re.split(r'(?<=[。！？])', reading(text)) if p.strip()]
    out, sr = [], 48000
    for p in parts:
        x, sr = pyopenjtalk.tts(p, speed=SPEED)
        out.append(x)
        out.append(np.zeros(int(sr * 0.25)))
    return (np.concatenate(out) if out else np.zeros(1)), sr

def silence(sec, sr=48000):
    return np.zeros(int(sr * sec))

PAUSE_RECALL = 2.5  # 丸暗記: 答えの前に自分で言ってみる間

def save_mp3(chunks, mp3, title):
    x = np.clip(np.concatenate(chunks), -32768, 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        w = wave.open(f.name, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(x.tobytes()); w.close()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-ac', '1', '-ar', '24000', '-b:a', '48k',
                        '-metadata', f'title={title}', '-metadata', 'artist=セキスペ・インシデントRPG', os.path.join(ROOT, mp3)], check=True)
        os.unlink(f.name)
    return round(len(x) / 48000)

def say(text):
    return tts(text)[0]

def main():
    terms = json.load(open(os.path.join(ROOT, 'data/terms.json')))
    lists = json.load(open(os.path.join(ROOT, 'data/memo_lists.json')))
    os.makedirs(os.path.join(ROOT, 'audio'), exist_ok=True)
    index = []
    def done(kind, name, mp3, n, sec):
        index.append({'kind': kind, 'g': name, 'file': mp3, 'n': n, 'sec': sec})
        print(kind, name, n, f'{sec // 60}分{sec % 60}秒', file=sys.stderr)
    for g in GROUPS:
        items = [t for t in terms if t['g'] == g]
        if not items:
            continue
        # 聞いて理解する
        ch = [say(f'セキスペ用語、{g}編。{len(items)}語です。用語のあと、少し間があるので、意味を思い出してから聞いてください。'), silence(1.5)]
        for t in items:
            ch += [say(f'{t["t"]}。'), silence(PAUSE_TERM), say(t['d']), silence(PAUSE_NEXT)]
        ch.append(say(f'{g}編は、ここまでです。'))
        mp3 = f'audio/terms-{SLUG[g]}.mp3'
        done('terms', g, mp3, len(items), save_mp3(ch, mp3, f'セキスペ用語 {g}編'))
        # 丸暗記：1回目はそのまま、2・3回目は答えの前に間
        ch = [say(f'丸暗記、{g}編。{len(items)}語。1つの用語を3回くり返します。2回目からは、答えの前に間があるので、先に声に出して言ってみてください。'), silence(1.5)]
        for t in items:
            a, q = say(t['s'] + '。'), say(f'{t["t"]}。')
            ch += [q, silence(0.4), a, silence(1.0)]
            for _ in range(2):
                ch += [q, silence(PAUSE_RECALL), a, silence(1.0)]
            ch.append(silence(0.8))
        ch.append(say(f'{g}編は、ここまでです。'))
        mp3 = f'audio/memo-{SLUG[g]}.mp3'
        done('memo', g, mp3, len(items), save_mp3(ch, mp3, f'セキスペ丸暗記 {g}編'))
    for i, L in enumerate(lists, 1):
        ch = [say(f'丸暗記、{L["name"]}。{L["intro"]}'), silence(1.5)]
        for rnd in range(2):
            if rnd:
                ch += [say('もう一度、最初からです。'), silence(1.0)]
            for q, a in L['items']:
                ch += [say(f'{q}は？'), silence(PAUSE_RECALL), say(a + '。'), silence(1.2)]
        ch.append(say(f'{L["name"]}は、ここまでです。'))
        mp3 = f'audio/list-{i}.mp3'
        done('list', L['name'], mp3, len(L['items']), save_mp3(ch, mp3, f'セキスペ丸暗記 {L["name"]}'))
    json.dump(index, open(os.path.join(ROOT, 'audio/index.json'), 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()
