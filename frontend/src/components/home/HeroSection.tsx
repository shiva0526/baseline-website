
import { useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';


const HeroSection = () => {
  const videoRef = useRef<HTMLVideoElement>(null);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.3,
        duration: 0.6,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: "easeOut",
      },
    },
  };

  return (
    <section className="relative min-h-screen md:h-screen overflow-hidden bg-black flex items-center pt-24 pb-16 md:py-0">
      {/* Background Video - Full width on mobile, right side on desktop */}
      <div className="absolute inset-0">
        <div className="w-full h-full flex">
          {/* Left side - solid black background on desktop */}
          <div className="hidden md:block md:w-1/2 bg-black"></div>
          
          {/* Right side - video with increased brightness */}
          <div className="w-full md:w-1/2 relative opacity-50 md:opacity-70">
            <video 
              ref={videoRef}
              autoPlay 
              muted 
              loop 
              playsInline
              className="w-full h-full object-cover brightness-125"
            >
              <source src="/videos/baseline_1.mp4" type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          </div>
        </div>
      </div>
      
      {/* Gradient Overlay - lighter to allow video to show through on right */}
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/60 md:bg-gradient-to-r md:from-black md:via-black/90 md:to-black/30"></div>
      
      {/* Content */}
      <div className="relative container mx-auto h-full flex items-center px-4 z-10">
        <div className="w-full flex items-center">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="w-full md:w-3/4 lg:w-1/2 max-w-2xl"
          >
            <motion.h1 
              variants={itemVariants}
              className="text-4xl sm:text-5xl md:text-7xl lg:text-8xl font-display font-bold text-white mb-4 sm:mb-6 leading-tight"
            >
              <span className="block">Level Up</span>
              <span className="block gradient-text">Your Game</span>
            </motion.h1>
            
            <motion.div 
              variants={itemVariants}
              className="text-base sm:text-xl md:text-2xl text-gray-200 mb-6 sm:mb-8 max-w-xl leading-relaxed"
            >
              Join the elite basketball academy where champions are made. 
              Professional coaching, modern facilities, proven results.
            </motion.div>
            
            <motion.div 
              variants={itemVariants}
              className="flex flex-col sm:flex-row flex-wrap gap-3 sm:gap-4"
            >
              <Link to="/programs" className="group w-full sm:w-auto">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-full sm:w-auto justify-center bg-baseline-yellow text-baseline-black font-bold px-6 sm:px-8 py-3.5 sm:py-4 rounded-lg flex items-center gap-3 transition-all duration-300 hover:shadow-2xl hover:shadow-baseline-yellow/30"
                >
                  Join Now
                  <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </motion.button>
              </Link>
              <Link to="/about" className="w-full sm:w-auto">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-full sm:w-auto border-2 border-baseline-yellow text-baseline-yellow font-bold px-6 sm:px-8 py-3.5 sm:py-4 rounded-lg transition-all duration-300 hover:bg-baseline-yellow hover:text-baseline-black"
                >
                  Learn More
                </motion.button>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </div>
      
      {/* Scroll Indicator */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
        className="hidden sm:flex absolute bottom-6 md:bottom-8 left-1/2 -translate-x-1/2 flex-col items-center"
      >
        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="w-0.5 h-16 bg-gradient-to-b from-baseline-yellow to-transparent"
        />
      </motion.div>
    </section>
  );
};

export default HeroSection;
