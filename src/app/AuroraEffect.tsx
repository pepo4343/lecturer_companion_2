import { motion } from "motion/react";
interface AuroraEffectProps {
    isTalking: boolean;
}

const AuroraEffect: React.FC<AuroraEffectProps> = ({ isTalking }) => {
    return (
        <div className="absolute bottom-0 left-0 w-full h-120 ">
            <svg
                className="absolute -bottom-30 left-0 w-full h-full"
                viewBox="0 0 1440 320"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                style={{ zIndex: 1 }}
            >
                <motion.g animate={{ opacity: isTalking?1:0.2}} initial={{opacity:0.2}}>
                    <motion.g
                        animate={{
                            scaleY: isTalking?[1, 1.1, 1, 1.2, 1.5, 1]:[1],
                        }}
                        transition={{
                            duration: 1,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    >
                        <motion.path
                            animate={{
                                x: [0, -200, 0],
                            }}
                            transition={{
                                duration: 15,
                                repeat: Infinity,
                                ease: "easeInOut",
                            }}
                            className="blur-2xl"
                            fill="#D266BD"
                            fillOpacity="0.5"
                            d="M0,224L48,213.3C96,203,192,181,288,186.7C384,192,480,224,576,229.3C672,235,768,213,864,197.3C960,181,1056,171,1152,186.7C1248,203,1344,245,1392,266.7L1440,288L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
                        />
                    </motion.g>
                    <motion.g
                        animate={{
                            scaleY: isTalking?[1, 1.6, 1, 1.3, 1.6, 1]:[1],
                        }}
                        transition={{
                            duration: 1.5,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    >
                        <motion.path
                            animate={{
                                x:[0, 100, 0],
                            }}
                            transition={{
                                duration: 10,
                                repeat: Infinity,
                                ease: "easeInOut",
                            }}
                            className="blur-lg"
                            fill="#26D4FB"
                            fillOpacity="0.5"
                            d="M0,288L48,272C96,256,192,224,288,197.3C384,171,480,149,576,154.7C672,160,768,192,864,197.3C960,203,1056,181,1152,176C1248,171,1344,181,1392,186.7L1440,192L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
                        />
                    </motion.g>
                    <motion.g
                        animate={{
                            scaleY: isTalking?[1, 1.3, 1, 1.1, 1.4, 1]:[1],
                        }}
                        transition={{
                            duration: 2,
                            repeat: Infinity,
                            ease: "easeInOut",
                        }}
                    >
                        <motion.path
                            animate={{
                                x: [0, 100, 0],
                            }}
                            transition={{
                                duration: 20,
                                repeat: Infinity,
                                ease: "easeInOut",
                            }}
                            className="blur-2xl"
                            fill="#ffffff"
                            fillOpacity="0.8"
                            d="M0,320L48,314.7C96,309,192,299,288,282.7C384,267,480,245,576,229.3C672,213,768,203,864,197.3C960,192,1056,192,1152,197.3C1248,203,1344,213,1392,218.7L1440,224L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
                        />
                    </motion.g>
                </motion.g>
            </svg>
        </div>
    );
};

export default AuroraEffect;
