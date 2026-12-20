import { BrainTest } from './components/BrainTest'
import { Compare } from './components/Compare'
import { Footer, Impact, Limitations, Nav } from './components/Closing'
import { Hero } from './components/Hero'
import { Methods } from './components/Methods'
import { Results } from './components/Results'
import { Science } from './components/Science'

export default function App() {
  return (
    <>
      <Nav />
      <main id="main">
        <Hero />
        <BrainTest />
        <Science />
        <Results />
        <Compare />
        <Methods />
        <Impact />
        <Limitations />
      </main>
      <Footer />
    </>
  )
}
