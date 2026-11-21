import { Container, Graphics } from "pixi.js";
import type { DeepReadonly, Effect } from "../../../game/types";
import { drawArrow } from "./arrowArt";

export class EffectView {
  public readonly id: number;
  public readonly container = new Container();

  private readonly graphic = new Graphics();
  private readonly fireballGlow = new Graphics();
  private readonly fireballFlames = new Graphics();
  private readonly fireballShockwave = new Graphics();
  private readonly fireballParticles = new Graphics();
  private readonly arrowGround = new Graphics();
  private readonly arrowTrail = new Graphics();
  private readonly arrowFeathers = new Graphics();
  private readonly arrowShaft = new Graphics();
  private readonly arrowHead = new Graphics();
  private readonly arrowDetails = new Graphics();
  private readonly zapGraphics = new Graphics();

  public constructor(effect: DeepReadonly<Effect>) {
    this.id = effect.id;
    this.container.addChild(
      this.fireballGlow,
      this.graphic,
      this.fireballFlames,
      this.fireballShockwave,
      this.fireballParticles,
      this.arrowGround,
      this.arrowTrail,
      this.arrowFeathers,
      this.arrowShaft,
      this.arrowHead,
      this.arrowDetails,
      this.zapGraphics
    );
    this.update(effect);
  }

  public update(effect: DeepReadonly<Effect>): void {
    const progress = Math.min(1, effect.age / effect.lifetime);
    this.container.position.set(effect.x, effect.y);
    this.graphic.clear();
    this.fireballGlow.clear();
    this.fireballFlames.clear();
    this.fireballShockwave.clear();
    this.fireballParticles.clear();
    this.arrowGround.clear();
    this.arrowTrail.clear();
    this.arrowFeathers.clear();
    this.arrowShaft.clear();
    this.arrowHead.clear();
    this.arrowDetails.clear();
    this.zapGraphics.clear();

    if (effect.style === "deployment") {
      this.drawDeployment(effect, progress);
      return;
    }

    if (effect.style === "fireball") {
      this.drawFireballExplosion(effect, progress);
      return;
    }

    if (effect.style === "arrows") {
      this.drawArrowVolley(effect, progress);
      return;
    }

    if (effect.style === "zap") {
      this.drawZap(effect, progress);
      return;
    }

    if (effect.style === "arrow-impact" || effect.style === "cannon-impact") {
      this.drawRangedImpact(effect, progress);
      return;
    }

    if (effect.style === "slash" || effect.style === "blunt" || effect.style === "spin") {
      this.drawAttackContact(effect, progress);
      return;
    }

    if (effect.style === "hit") {
      this.drawHit(effect, progress);
      return;
    }

    if (effect.style === "death") {
      this.drawDeath(effect, progress);
      return;
    }

    const radius = effect.radius * (0.45 + progress * 0.65);
    const color = 0xffad55;

    this.graphic.circle(0, 0, radius).stroke({
      color,
      width: 4,
      alpha: 1 - progress
    });
  }

  public destroy(): void {
    this.container.destroy({ children: true });
  }

  private drawAttackContact(effect: DeepReadonly<Effect>, progress: number): void {
    const fade = 1 - progress;
    const radius = effect.radius * (0.3 + progress * 0.85);
    const color = effect.style === "slash" ? 0xeaf7ff : effect.style === "spin" ? 0xffc45e : 0xd9c49b;

    if (effect.style === "slash") {
      const angle = -0.72 + progress * 1.15;
      const inner = radius * 0.12;
      const outer = radius * 1.35;
      this.graphic.moveTo(Math.cos(angle - 0.48) * inner, Math.sin(angle - 0.48) * inner)
        .quadraticCurveTo(Math.cos(angle) * outer * 0.72, Math.sin(angle) * outer * 0.72 - 5,
          Math.cos(angle + 0.48) * outer, Math.sin(angle + 0.48) * outer)
        .stroke({ color, width: 5 * fade + 0.8, alpha: 0.95 * fade, cap: "round" });
      this.graphic.moveTo(Math.cos(angle - 0.3) * inner, Math.sin(angle - 0.3) * inner)
        .quadraticCurveTo(Math.cos(angle + 0.12) * outer * 0.7, Math.sin(angle + 0.12) * outer * 0.7,
          Math.cos(angle + 0.58) * outer * 0.9, Math.sin(angle + 0.58) * outer * 0.9)
        .stroke({ color: 0xffffff, width: 1.8 * fade, alpha: 0.85 * fade, cap: "round" });
    } else if (effect.style === "blunt") {
      this.graphic.ellipse(0, 3, radius * 0.95, radius * 0.48)
        .stroke({ color, width: 4 * fade + 0.5, alpha: 0.82 * fade });
      for (let index = 0; index < 6; index += 1) {
        const angle = index / 6 * Math.PI * 2;
        const distance = radius * (0.35 + progress * 0.55);
        this.graphic.circle(Math.cos(angle) * distance, Math.sin(angle) * distance, 2.2 * fade + 0.5)
          .fill({ color: 0xf3dfb8, alpha: 0.9 * fade });
      }
    } else {
      this.graphic.arc(0, 0, radius * 0.9, -0.8 + progress * 1.5, 1.8 + progress * 1.5)
        .stroke({ color, width: 6 * fade + 0.8, alpha: 0.92 * fade, cap: "round" });
      this.graphic.arc(0, 0, radius * 0.62, -0.6 + progress * 1.5, 1.6 + progress * 1.5)
        .stroke({ color: 0xfff0bd, width: 2.2 * fade, alpha: 0.88 * fade, cap: "round" });
    }
  }

  private drawRangedImpact(effect: DeepReadonly<Effect>, progress: number): void {
    const fade = 1 - progress;
    const radius = effect.radius * (0.25 + progress * 0.9);
    const cannon = effect.style === "cannon-impact";
    const color = cannon ? 0xd6c7a0 : 0xe8d9a8;
    this.graphic.circle(0, 0, radius * (cannon ? 0.72 : 0.48))
      .stroke({ color, width: (cannon ? 5 : 2.8) * fade + 0.5, alpha: 0.9 * fade });
    if (cannon) {
      this.graphic.ellipse(0, 3, radius * 1.05, radius * 0.42)
        .fill({ color: 0x9b8b6d, alpha: 0.22 * fade });
    }
    for (let index = 0; index < (cannon ? 10 : 6); index += 1) {
      const angle = index / (cannon ? 10 : 6) * Math.PI * 2 + 0.2;
      const inner = radius * 0.28;
      const outer = radius * (0.78 + (index % 3) * 0.12);
      this.graphic.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
        .lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
        .stroke({ color: cannon ? 0xb5a17c : 0xf4e3b5, width: (cannon ? 2.8 : 1.8) * fade, alpha: 0.92 * fade, cap: "round" });
    }
    const flash = Math.max(0, 1 - progress * 5);
    if (flash > 0) this.graphic.circle(0, 0, radius * 0.32).fill({ color: 0xffffff, alpha: flash * (cannon ? 0.75 : 0.55) });
  }

  private drawHit(effect: DeepReadonly<Effect>, progress: number): void {
    const radius = effect.radius * (0.35 + progress * 1.15);
    const fade = 1 - progress;
    this.graphic.circle(0, 0, radius).stroke({
      color: 0xfff0bd,
      width: 3.2 * fade + 0.6,
      alpha: 0.95 * fade
    });

    for (let index = 0; index < 9; index += 1) {
      const angle = index / 9 * Math.PI * 2 + 0.18;
      const inner = radius * (0.28 + (index % 3) * 0.08);
      const outer = radius * (0.78 + (index % 4) * 0.09);
      this.graphic.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
        .lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
        .stroke({
          color: index % 3 === 0 ? 0xffffff : 0xf2c96f,
          width: 1.4 + (index % 3) * 0.55,
          alpha: fade * 0.9,
          cap: "round"
        });
    }

    const flash = Math.max(0, 1 - progress * 5);
    if (flash > 0) {
      this.graphic.circle(0, 0, effect.radius * (0.2 + progress * 0.25))
        .fill({ color: 0xffffff, alpha: flash * 0.72 });
    }
  }

  private drawDeath(effect: DeepReadonly<Effect>, progress: number): void {
    const fade = Math.pow(1 - progress, 1.25);
    const radius = effect.radius * (0.2 + progress * 1.05);
    this.graphic.circle(0, 0, radius).stroke({
      color: effect.side === "red" ? 0xf3a17e : 0x9dd4f0,
      width: 4 * (1 - progress) + 0.8,
      alpha: 0.82 * fade
    });

    for (let index = 0; index < 12; index += 1) {
      const angle = index / 12 * Math.PI * 2 + 0.14;
      const distance = effect.radius * (0.18 + progress * (0.58 + (index % 3) * 0.12));
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance + progress * progress * 9;
      const size = (3.5 + (index % 3) * 1.4) * (1 - progress * 0.45);
      this.graphic.moveTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size)
        .lineTo(x - Math.sin(angle) * size * 0.7, y + Math.cos(angle) * size * 0.7)
        .lineTo(x - Math.cos(angle) * size, y - Math.sin(angle) * size)
        .closePath()
        .fill({ color: index % 3 === 0 ? 0xffe2a0 : 0xd7d6c8, alpha: fade * 0.9 });
    }

    this.graphic.circle(0, 0, effect.radius * (0.12 + progress * 0.22))
      .fill({ color: 0xffe5b0, alpha: 0.42 * Math.max(0, 1 - progress * 3) });
  }

  private drawFireballExplosion(effect: DeepReadonly<Effect>, progress: number): void {
    const radius = effect.radius;
    const expansion = 1 - Math.pow(1 - progress, 3);
    const fade = Math.pow(1 - progress, 1.12);
    const pulse = 0.94 + Math.sin(progress * 18) * 0.06;

    this.fireballGlow
      .ellipse(
        0,
        radius * 0.17,
        radius * (0.48 + expansion * 0.48),
        radius * (0.18 + expansion * 0.12)
      )
      .fill({ color: 0x3b241b, alpha: 0.3 * fade });

    this.fireballGlow
      .circle(0, 0, radius * (0.16 + expansion * 0.55))
      .fill({ color: 0xe94718, alpha: 0.2 * fade });
    this.fireballGlow
      .circle(0, 0, radius * (0.1 + expansion * 0.36))
      .fill({ color: 0xff8a27, alpha: 0.24 * fade * pulse });

    const flash = Math.max(0, 1 - progress * 4.5);
    if (flash > 0) {
      this.fireballGlow
        .circle(0, 0, radius * (0.13 + progress * 0.56))
        .fill({ color: 0xffedbd, alpha: 0.62 * flash });
    }

    const baseRadius = radius * (0.2 + expansion * 0.65);
    const tongueLength = radius * (0.16 + (1 - progress) * 0.14);
    const tongueWidth = radius * 0.052 * (0.88 + expansion * 0.12);

    const drawTongue = (
      angle: number,
      startRadius: number,
      length: number,
      width: number,
      color: number,
      alpha: number
    ): void => {
      const directionX = Math.cos(angle);
      const directionY = Math.sin(angle);
      const perpendicularX = -directionY;
      const perpendicularY = directionX;
      const centerX = directionX * startRadius;
      const centerY = directionY * startRadius;
      const tipX = directionX * (startRadius + length);
      const tipY = directionY * (startRadius + length);
      const controlRadius = startRadius + length * 0.54;
      const controlLeftX = directionX * controlRadius + perpendicularX * width * 0.9;
      const controlLeftY = directionY * controlRadius + perpendicularY * width * 0.9;
      const controlRightX = directionX * controlRadius - perpendicularX * width * 0.9;
      const controlRightY = directionY * controlRadius - perpendicularY * width * 0.9;

      this.fireballFlames
        .moveTo(
          centerX + perpendicularX * width,
          centerY + perpendicularY * width
        )
        .quadraticCurveTo(controlLeftX, controlLeftY, tipX, tipY)
        .quadraticCurveTo(
          controlRightX,
          controlRightY,
          centerX - perpendicularX * width,
          centerY - perpendicularY * width
        )
        .closePath()
        .fill({ color, alpha });
    };

    for (let index = 0; index < 13; index += 1) {
      const angle = (Math.PI * 2 * index) / 13 + 0.12;
      const lengthVariation = 0.78 + (index % 4) * 0.11;
      const color = index % 3 === 0
        ? 0xd93617
        : index % 3 === 1 ? 0xf35b18 : 0xff8420;

      drawTongue(
        angle,
        baseRadius,
        tongueLength * lengthVariation,
        tongueWidth * (0.82 + (index % 3) * 0.12),
        color,
        0.88 * fade
      );
    }

    for (let index = 0; index < 8; index += 1) {
      const angle = (Math.PI * 2 * index) / 8 + 0.42;
      drawTongue(
        angle,
        baseRadius * 0.88,
        tongueLength * 0.62,
        tongueWidth * 0.55,
        index % 2 === 0 ? 0xffb42f : 0xffd65c,
        0.82 * fade
      );
    }

    const shockwaveRadius = radius * (0.2 + expansion * 1.02);
    this.fireballShockwave
      .circle(0, 0, shockwaveRadius)
      .stroke({
        color: 0xffc15a,
        width: Math.max(1.2, 7 * (1 - progress)),
        alpha: 0.64 * fade
      });
    this.fireballShockwave
      .circle(0, 0, shockwaveRadius * 0.83)
      .stroke({
        color: 0xff6b27,
        width: Math.max(1, 3.5 * (1 - progress)),
        alpha: 0.34 * fade
      });

    for (let index = 0; index < 18; index += 1) {
      const angle = index * 2.399963 + 0.18;
      const speed = 0.5 + (index % 5) * 0.105;
      const distance = radius * (0.12 + expansion * speed);
      const gravity = radius * progress * progress * (0.12 + (index % 3) * 0.035);
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance + gravity;
      const tailLength = radius * (0.065 + (index % 3) * 0.018) * (1 - progress);
      const tailX = x - Math.cos(angle) * tailLength;
      const tailY = y - Math.sin(angle) * tailLength;
      const particleSize = 1.5 + (index % 3) * 0.85;
      const alpha = fade * (0.72 + (index % 4) * 0.07);
      const color = index % 3 === 0 ? 0xffed9a : index % 3 === 1 ? 0xff9a31 : 0xe94a1d;

      this.fireballParticles
        .moveTo(tailX, tailY)
        .lineTo(x, y)
        .stroke({
          color,
          width: particleSize,
          alpha,
          cap: "round"
        });
      this.fireballParticles
        .circle(x, y, particleSize * 0.68)
        .fill({ color, alpha });
    }
  }

  private drawArrowVolley(effect: DeepReadonly<Effect>, progress: number): void {
    const radius = effect.radius;
    const age = effect.age;
    const ringProgress = Math.min(1, age / 0.24);
    const ringFade = 1 - Math.min(1, age / 0.46);
    const teamFletching = effect.side === "red" ? 0xc56e65 : 0x659bc8;
    const arrowLayers = {
      trail: this.arrowTrail,
      feathers: this.arrowFeathers,
      shaft: this.arrowShaft,
      head: this.arrowHead,
      details: this.arrowDetails
    };

    this.arrowGround
      .ellipse(0, 4, radius * 0.87, radius * 0.79)
      .fill({ color: 0x3b3327, alpha: 0.085 * ringFade });

    this.arrowGround
      .circle(0, 0, radius * (0.78 + ringProgress * 0.13))
      .stroke({
        color: 0xe6c77f,
        width: 2.5 * (1 - ringProgress * 0.55),
        alpha: 0.38 * ringFade
      });

    this.arrowGround
      .circle(0, 0, radius * 0.72)
      .stroke({
        color: 0x51452f,
        width: 1.1,
        alpha: 0.16 * ringFade
      });

    const arrowCount = 20;
    for (let index = 0; index < arrowCount; index += 1) {
      const spiralAngle = index * 2.399963 + 0.31;
      const normalizedDistance = Math.sqrt((index + 0.5) / arrowCount);
      const distance = radius * normalizedDistance * 0.82;
      const landingX = Math.cos(spiralAngle) * distance;
      const landingY = Math.sin(spiralAngle) * distance;
      const startDelay = (index % 6) * 0.026 + normalizedDistance * 0.028;
      const flightDuration = 0.25 + (index % 4) * 0.014;
      const localAge = age - startDelay;

      if (localAge < 0) continue;

      const flightProgress = Math.min(1, localAge / flightDuration);
      const easedFlight = 1 - Math.pow(1 - flightProgress, 2.15);
      const lift = 94 + (index % 4) * 9;
      const lateralDrift = 12 + (index % 3) * 3;
      const tipX = landingX - (1 - easedFlight) * lateralDrift;
      const tipY = landingY - (1 - easedFlight) * lift;
      const landedAge = Math.max(0, localAge - flightDuration);
      const visibility = landedAge > 0.32
        ? 1 - Math.min(1, (landedAge - 0.32) / 0.38)
        : 1;
      const lean = ((index % 7) - 3) * 0.055;
      const alpha = 0.96 * visibility;

      if (flightProgress >= 1) {
        this.arrowGround
          .ellipse(landingX + 3, landingY + 3, 8.5, 3.2)
          .fill({ color: 0x252b20, alpha: 0.28 * visibility });

        if (landedAge < 0.1) {
          const dust = 1 - landedAge / 0.1;
          this.arrowGround
            .ellipse(
              landingX,
              landingY + 1,
              8 + dust * 8,
              3 + dust * 3
            )
            .fill({ color: 0xcab584, alpha: 0.2 * dust });
        }
      }

      drawArrow(arrowLayers, {
        tipX,
        tipY,
        angle: Math.PI / 2 + lean,
        length: 30 + (index % 4) * 2,
        scale: 0.86 + (index % 3) * 0.055,
        alpha,
        fletchingColor: teamFletching,
        trailColor: 0xffe4a3,
        trailLength: flightProgress < 1 ? 18 * (1 - flightProgress) : 0,
        trailAlpha: flightProgress < 1 ? 0.54 * (1 - flightProgress) : 0
      });
    }

    const flash = Math.max(0, 1 - age / 0.12);
    if (flash > 0) {
      this.arrowGround
        .circle(0, 0, radius * (0.24 + flash * 0.12))
        .fill({ color: 0xfff0c6, alpha: 0.13 * flash });
    }

    void progress;
  }

  private drawZap(effect: DeepReadonly<Effect>, progress: number): void {
    const radius = effect.radius;
    const fade = 1 - progress;
    const flash = Math.max(0, 1 - effect.age / 0.11);
    const ringRadius = radius * (0.42 + Math.min(1, effect.age / 0.2) * 0.7);
    this.zapGraphics.circle(0, 0, radius * 0.28).fill({ color: 0xc8f6ff, alpha: 0.22 * flash });
    this.zapGraphics.circle(0, 0, ringRadius).stroke({ color: 0x6bdfff, width: 3.5 * fade + 0.5, alpha: 0.72 * fade });
    this.zapGraphics.circle(0, 0, ringRadius * 0.88).stroke({ color: 0xe7fbff, width: 1.4, alpha: 0.62 * fade });

    const drawBolt = (points: { x: number; y: number }[], width: number): void => {
      for (let index = 0; index < points.length; index += 1) {
        const point = points[index];
        if (index === 0) this.zapGraphics.moveTo(point.x, point.y);
        else this.zapGraphics.lineTo(point.x, point.y);
      }
      this.zapGraphics.stroke({ color: 0x5bcfff, width: width + 3, alpha: 0.32 * fade, cap: "round", join: "round" });
      for (let index = 0; index < points.length; index += 1) {
        const point = points[index];
        if (index === 0) this.zapGraphics.moveTo(point.x, point.y);
        else this.zapGraphics.lineTo(point.x, point.y);
      }
      this.zapGraphics.stroke({ color: 0xeafcff, width, alpha: 0.98 * fade, cap: "round", join: "round" });
    };

    drawBolt([
      { x: -radius * 0.06, y: -radius * 1.12 },
      { x: radius * 0.11, y: -radius * 0.68 },
      { x: -radius * 0.08, y: -radius * 0.31 },
      { x: radius * 0.13, y: radius * 0.05 },
      { x: -radius * 0.04, y: radius * 0.42 },
      { x: radius * 0.02, y: radius * 0.78 }
    ], Math.max(2, radius * 0.045));

    for (let branch = 0; branch < 5; branch += 1) {
      const angle = branch / 5 * Math.PI * 2 + 0.2;
      const startRadius = radius * (0.12 + (branch % 3) * 0.12);
      const endRadius = radius * (0.72 + (branch % 2) * 0.12);
      const startX = Math.cos(angle + 0.7) * startRadius;
      const startY = Math.sin(angle + 0.7) * startRadius;
      const endX = Math.cos(angle) * endRadius;
      const endY = Math.sin(angle) * endRadius;
      drawBolt([
        { x: startX, y: startY },
        { x: (startX + endX) * 0.5 + Math.sin(angle * 3) * radius * 0.12, y: (startY + endY) * 0.5 },
        { x: endX, y: endY }
      ], Math.max(1.2, radius * 0.018));
    }

    for (let index = 0; index < 12; index += 1) {
      const angle = index * 2.399963;
      const distance = radius * (0.22 + (index % 4) * 0.13);
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance;
      const size = 1.5 + (index % 3);
      this.zapGraphics.circle(x, y, size).fill({
        color: index % 3 === 0 ? 0xffffff : 0x77dcff,
        alpha: (0.5 + Math.abs(Math.sin(effect.age * 35 + index)) * 0.5) * fade
      });
    }
  }

  private drawDeployment(effect: DeepReadonly<Effect>, progress: number): void {
    const color = effect.side === "red" ? 0xff958c : 0x91c9ff;
    const fade = 1 - progress;
    const expansion = 1 - Math.pow(1 - progress, 3);
    const radius = effect.radius;

    this.graphic.ellipse(
      0,
      2,
      radius * (0.78 + expansion * 0.5),
      radius * (0.3 + expansion * 0.12)
    ).fill({
      color,
      alpha: 0.16 * fade
    });

    this.graphic.circle(0, 0, radius * (0.45 + expansion * 1.1)).stroke({
      color,
      width: 3.5 * fade + 0.5,
      alpha: 0.75 * fade
    });

    this.graphic.circle(0, 0, radius * (0.22 + expansion * 0.52)).stroke({
      color: 0xf4f0df,
      width: 1.5,
      alpha: Math.max(0, 0.55 - progress * 1.8)
    });

    const particleDistance = radius * (0.55 + expansion * 1.05);
    for (let index = 0; index < 8; index += 1) {
      const angle = (Math.PI * 2 * index) / 8 + 0.18;
      const x = Math.cos(angle) * particleDistance;
      const y = Math.sin(angle) * particleDistance - progress * 5;
      const particleRadius = 2.5 * fade + 0.5;

      this.graphic.circle(x, y, particleRadius).fill({
        color,
        alpha: 0.8 * fade
      });
    }

    const flashAlpha = Math.max(0, 1 - progress * 4);
    if (flashAlpha > 0) {
      this.graphic.circle(0, 0, radius * (0.3 + progress * 0.45)).fill({
        color: 0xf7f4e8,
        alpha: 0.22 * flashAlpha
      });
    }
  }
}
