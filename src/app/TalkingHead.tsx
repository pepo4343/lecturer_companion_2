import React from "react";
import { motion } from "motion/react";
interface TalkingHeadProps {
    talking: boolean;
}
const TalkingHead: React.FC<TalkingHeadProps> = ({ talking }) => {
    console.log(talking);

    return (
        <svg
            className="w-100 h-100 overflow-visible"
            viewBox="0 0 2884 2884"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
        >
            <motion.g
                animate={{
                    translateY: [-100, 100],
                    transition: {
                        duration: 5,
                        repeat: Infinity,
                        repeatType: "reverse",
                    },
                }}
                initial={{
                    translateY: -20,
                }}
            >
                <motion.g
                    animate={
                        talking
                            ? {
                                  rotate: ["0deg", "10deg", "0deg"],
                                  transition: {
                                      duration: 5,
                                      repeat: Infinity,
                                  },
                              }
                            : {
                                  rotate: "0deg",
                                  transition: {
                                      duration: 1,
                                  },
                              }
                    }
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
                        className={`fill-background animate-blink-eye transform-box-fill `}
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
                        className={`fill-background transform-box-fill`}
                        animate={
                            talking
                                ? {
                                      scaleY: [1, 1.6, 1.2, 2, 1],
                                      transition: {
                                          duration: 1,
                                          repeat: Infinity,
                                      },
                                  }
                                : {
                                      scaleY: 1,
                                      transition: {
                                          duration: 1,
                                      },
                                  }
                        }
                    />
                </motion.g>
            </motion.g>
        </svg>
    );
};

export default TalkingHead;
