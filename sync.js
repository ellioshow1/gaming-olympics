/* Live updates: a tiny MQTT-over-WebSocket client plus signed messages.
   Every state is signed by the control link's private key, so anyone can read
   but only a control link can change what people see. */
(function (root) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  function packet(head, body) {
    const len = []; let n = body.length;
    do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n);
    return new Uint8Array([head, ...len, ...body]);
  }

  class Broker {
    constructor(url, topic, on) { this.url = url; this.topic = topic; this.on = on; this.wait = 1000; this.up = false; this.open(); }
    open() {
      clearTimeout(this.retry); this.buf = new Uint8Array(0);
      let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.again(); }
      this.ws = ws; ws.binaryType = 'arraybuffer';
      const slow = setTimeout(() => ws.close(), 9000);
      ws.onopen = () => ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 50, ...str('go' + Math.random().toString(36).slice(2, 14))]));
      ws.onmessage = e => { if (this.ws === ws) { this.seen = Date.now(); this.feed(new Uint8Array(e.data), slow); } };
      ws.onerror = () => {};
      ws.onclose = () => { clearTimeout(slow); if (this.ws !== ws) return; clearInterval(this.ping); const was = this.up; this.up = false; if (was) this.on.change(); this.again(); };
    }
    again() { clearTimeout(this.retry); this.retry = setTimeout(() => this.open(), this.wait); this.wait = Math.min(this.wait * 1.7, 20000); }
    wake() { if (!this.up || Date.now() - this.seen > 70000) { const old = this.ws; this.ws = null; this.up = false; clearInterval(this.ping); try { old && old.close(); } catch (e) {} this.wait = 1000; this.open(); } }
    feed(chunk, slow) {
      const all = new Uint8Array(this.buf.length + chunk.length); all.set(this.buf); all.set(chunk, this.buf.length); this.buf = all;
      for (;;) {
        const b = this.buf; if (b.length < 2) return;
        let len = 0, mul = 1, i = 1, d;
        do { if (i >= b.length) return; d = b[i++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
        if (b.length < i + len) return;
        const type = b[0] >> 4, qos = (b[0] >> 1) & 3, body = b.subarray(i, i + len); this.buf = b.slice(i + len);
        if (type === 2) {
          if (body[1] !== 0) return this.ws.close();
          clearTimeout(slow); this.ws.send(packet(0x82, [0, 1, ...str(this.topic), 0]));
          this.ping = setInterval(() => { try { this.ws.send(new Uint8Array([0xC0, 0])); } catch (e) {} }, 25000);
        } else if (type === 9) { this.up = true; this.wait = 1000; this.on.change(); this.on.ready(this); }
        else if (type === 3) { const tl = body[0] * 256 + body[1]; this.on.message(dec.decode(body.subarray(2 + tl + (qos ? 2 : 0))), this); }
      }
    }
    publish(text) { if (!this.up) return false; try { this.ws.send(packet(0x31, [...str(this.topic), ...enc.encode(text)])); return true; } catch (e) { return false; } }
  }

  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
  const Keys = {
    pub: jwk => crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, ALG, false, ['verify']),
    priv: (jwk, d) => crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d }, ALG, false, ['sign']),
    sign: async (key, text) => b64(await crypto.subtle.sign(SIG, key, enc.encode(text))),
    verify: async (key, text, sig) => { try { return await crypto.subtle.verify(SIG, key, unb64(sig), enc.encode(text)); } catch (e) { return false; } }
  };
  root.Broker = Broker; root.Keys = Keys;
})(typeof window === 'undefined' ? globalThis : window);
