/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { ClothingRenderer } from '../game/textures/ClothingRenderer';
import { EquippedClothingState } from '../game/types';

interface ClothingItemCanvasProps {
  itemId: string;
  gender: 'male' | 'female';
  className?: string;
}

export const ClothingItemPreviewCanvas: React.FC<ClothingItemCanvasProps> = ({
  itemId,
  gender,
  className = 'w-11 h-11',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    ClothingRenderer.renderClothingItemPreviewCanvas(canvasRef.current, itemId, gender);
  }, [itemId, gender]);

  return (
    <canvas
      ref={canvasRef}
      width={128}
      height={128}
      className={className}
      aria-hidden="true"
    />
  );
};

interface CharacterOutfitPreviewCanvasProps {
  gender: 'male' | 'female';
  equipped: EquippedClothingState;
  direction?: 0 | 1 | 2 | 3;
  faceShape?: string;
  hairStyle?: string;
  hairColor?: string;
  skinTone?: string;
  animateIdle?: boolean;
  className?: string;
}

export const CharacterOutfitPreviewCanvas: React.FC<CharacterOutfitPreviewCanvasProps> = ({
  gender,
  equipped,
  direction = 0,
  faceShape,
  hairStyle,
  hairColor,
  skinTone,
  animateIdle = false,
  className = 'w-24 h-32',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [breathToggle, setBreathToggle] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);

  // Instant crisp reset whenever appearance options change so preview reacts immediately
  useEffect(() => {
    setBreathToggle(false);
  }, [gender, faceShape, hairStyle, hairColor, skinTone, direction]);

  useEffect(() => {
    if (!animateIdle) {
      setBreathToggle(false);
      setIsBlinking(false);
      return;
    }

    const breathTimer = window.setInterval(() => {
      setBreathToggle((prev) => !prev);
    }, 920);

    let blinkOpenTimer: number | undefined;
    const blinkLoop = window.setInterval(() => {
      setIsBlinking(true);
      blinkOpenTimer = window.setTimeout(() => {
        setIsBlinking(false);
      }, 155);
    }, 3400);

    return () => {
      window.clearInterval(breathTimer);
      window.clearInterval(blinkLoop);
      if (blinkOpenTimer !== undefined) window.clearTimeout(blinkOpenTimer);
    };
  }, [animateIdle]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const frameOverride = animateIdle && breathToggle ? direction * 4 + 3 : direction * 4;
    ClothingRenderer.renderCharacterPreviewCanvas(
      canvasRef.current,
      gender,
      equipped,
      direction,
      {
        faceShape,
        hairStyle,
        hairColor,
        skinTone,
        isBlinking: animateIdle && isBlinking,
      },
      frameOverride
    );
  }, [
    gender,
    equipped,
    direction,
    faceShape,
    hairStyle,
    hairColor,
    skinTone,
    animateIdle,
    breathToggle,
    isBlinking,
  ]);

  return (
    <canvas
      ref={canvasRef}
      width={256}
      height={352}
      className={className}
    />
  );
};
