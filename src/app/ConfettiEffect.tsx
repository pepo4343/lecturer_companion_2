"use client";
import { useEffect, useState } from "react";
import Confetti from "react-confetti";

interface ConfettiEffectProps {
    isSplash: boolean;
}
const ConfettiEffect = ({ isSplash }: ConfettiEffectProps) => {
    const [screenWidth, setScreenWidth] = useState(0);
    const [screenHeight, setScreenHeight] = useState(0);
    useEffect(() => {
        const handleResize = () => {
            setScreenWidth(window.innerWidth);
            setScreenHeight(window.innerHeight);
        };

        const initialFrame = window.requestAnimationFrame(handleResize);
        window.addEventListener("resize", handleResize);
        return () => {
            window.cancelAnimationFrame(initialFrame);
            window.removeEventListener("resize", handleResize);
        };
    }, []);

    return isSplash && (
        <Confetti
            width={screenWidth}
            height={screenHeight}
            gravity={0.3}
            recycle={false}
            initialVelocityY={{ min: -30, max: -15 }}
            initialVelocityX={{ min: -15, max: 15 }}
            confettiSource={{
                x: 0,
                y: screenHeight,
                w: screenWidth,
                h: 0,
              }}
            numberOfPieces={10}
            drawShape={(ctx) => {
                ctx.beginPath();
                // Set a larger font size for the emoji
                ctx.font = '32px serif';
                // Set the text alignment and baseline for accurate positioning
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                // Draw the emoji at the center of the particle
                ctx.fillText("😊", 0, 0);
                ctx.closePath();
            }}
        />
    );
};

export default ConfettiEffect;
