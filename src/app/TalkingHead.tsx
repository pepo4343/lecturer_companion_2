import React from "react";
import { motion } from "motion/react";

interface TalkingHeadProps {
    talking: boolean;
    className?: string;
}

const TalkingHead: React.FC<TalkingHeadProps> = ({ talking, className }) => {
    return (
        <svg
            className={`${className ?? "h-100 w-100"} overflow-visible`}
            viewBox="0 0 2884 2884"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            focusable="false"
        >
            <motion.g
                animate={{ y: [-55, 45, -55] }}
                initial={{ y: -20 }}
                transition={{
                    duration: 6.8,
                    ease: "easeInOut",
                    repeat: Infinity,
                }}
            >
                <motion.g
                    style={{ transformOrigin: "50% 50%" }}
                    animate={
                        talking
                            ? { rotate: [0, 4, -2, 0] }
                            : { rotate: [-1, 1, -1] }
                    }
                    transition={{
                        duration: talking ? 2.8 : 6,
                        ease: "easeInOut",
                        repeat: Infinity,
                    }}
                >
                    <circle
                        cx="1442"
                        cy="1442"
                        r="1442"
                        className="fill-blue-500"
                    />
                    <ellipse
                        cx="1221"
                        cy="1087.5"
                        rx="84"
                        ry="109.5"
                        className="fill-background animate-blink-eye transform-box-fill"
                    />
                    <ellipse
                        cx="1662"
                        cy="1087.5"
                        rx="84"
                        ry="109.5"
                        className="fill-background animate-blink-eye transform-box-fill"
                    />
                    <motion.path
                        d="M1798 1441.5C1798 1480.99 1638.61 1550.5 1442 1550.5C1245.39 1550.5 1086 1480.99 1086 1441.5C1086 1402.01 1245.39 1404 1442 1404C1638.61 1404 1798 1402.01 1798 1441.5Z"
                        className="fill-background transform-box-fill"
                        animate={
                            talking
                                ? { scaleY: [1, 1.55, 1.15, 1.8, 1] }
                                : { scaleY: 1 }
                        }
                        transition={{
                            duration: talking ? 0.9 : 0.5,
                            ease: "easeInOut",
                            repeat: talking ? Infinity : 0,
                        }}
                    />
                </motion.g>
            </motion.g>
        </svg>
    );
};

export default TalkingHead;
