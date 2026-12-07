"""用語の音声ファイル(MP3)を作る。画面を消しても聞けるように、アプリの「耳で聞く」から再生する。
使い方: pip install pyopenjtalk numpy して  python tools/make_audio.py
入力 data/terms.json → 出力 audio/terms-<分野>.mp3 と audio/index.json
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
 'GDPR': 'ジーディーピーアール', 'PCI DSS': 'ピーシーアイ・ディーエスエス', 'AI': 'エーアイ', 'EU': 'イーユー',
}
LETTER = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', ['エー', 'ビー', 'シー', 'ディー', 'イー', 'エフ', 'ジー', 'エイチ', 'アイ', 'ジェー', 'ケー', 'エル', 'エム', 'エヌ', 'オー', 'ピー', 'キュー', 'アール', 'エス', 'ティー', 'ユー', 'ブイ', 'ダブリュー', 'エックス', 'ワイ', 'ゼット']))
_keys = sorted(READ, key=len, reverse=True)
_pat = re.compile('|'.join(re.escape(k) for k in _keys))

def reading(s):
    s = re.sub(r'(?<=ISO/IEC )\d{5}|(?<=JIS Q )\d{5}|(?<=27001と)\d{5}', lambda m: ''.join(['ゼロ', 'イチ', 'ニー', 'サン', 'ヨン', 'ゴー', 'ロク', 'ナナ', 'ハチ', 'キュー'][int(c)] for c in m.group(0)), s)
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

def main():
    terms = json.load(open(os.path.join(ROOT, 'data/terms.json')))
    os.makedirs(os.path.join(ROOT, 'audio'), exist_ok=True)
    index = []
    for g in GROUPS:
        items = [t for t in terms if t['g'] == g]
        if not items:
            continue
        chunks = [tts(f'セキスペ用語、{g}編。{len(items)}語です。用語のあと、少し間があるので、意味を思い出してから聞いてください。')[0], silence(1.5)]
        for t in items:
            chunks += [tts(f'{t["t"]}。')[0], silence(PAUSE_TERM), tts(t['d'])[0], silence(PAUSE_NEXT)]
        chunks.append(tts(f'{g}編は、ここまでです。')[0])
        x = np.concatenate(chunks)
        x = np.clip(x, -32768, 32767).astype(np.int16)
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
            w = wave.open(f.name, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000); w.writeframes(x.tobytes()); w.close()
            mp3 = f'audio/terms-{SLUG[g]}.mp3'
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f.name, '-ac', '1', '-ar', '24000', '-b:a', '48k',
                            '-metadata', f'title=セキスペ用語 {g}編', '-metadata', 'artist=セキスペ・インシデントRPG', os.path.join(ROOT, mp3)], check=True)
            os.unlink(f.name)
        sec = round(len(x) / 48000)
        index.append({'g': g, 'file': mp3, 'n': len(items), 'sec': sec})
        print(g, len(items), f'{sec // 60}分{sec % 60}秒', file=sys.stderr)
    json.dump(index, open(os.path.join(ROOT, 'audio/index.json'), 'w'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()
